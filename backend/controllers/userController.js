import bcrypt from 'bcryptjs';
import User from '../models/User.js';

export const getUsers = async (req, res) => {
  try {
    const users = await User.findAll();
    res.json(users);
  } catch (err) { 
    console.error('getUsers error:', err);
    res.status(500).json({ message: err.message }); 
  }
};

export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

export const updateUser = async (req, res) => {
  try {
    let roleId = req.body.roleId;
    if (req.body.role) {
      roleId = await User.getRoleId(req.body.role);
    }
    const user = await User.update(req.params.id, { ...req.body, roleId });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

export const deleteUser = async (req, res) => {
  try {
    const userToDelete = await User.findById(req.params.id);
    
    if (!userToDelete) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const currentUserRole = req.user.role;
    const targetUserRole = userToDelete.RoleName;
    
    if (req.user.userId === parseInt(req.params.id)) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }
    
    if (targetUserRole === 'Admin' && currentUserRole === 'Admin') {
      return res.status(403).json({ message: 'Admins cannot delete other admins' });
    }
    
    if (currentUserRole !== 'Admin') {
      return res.status(403).json({ message: 'Only admins can delete users' });
    }
    
    await User.delete(req.params.id);
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.userId);
    const valid = await bcrypt.compare(currentPassword, user.PasswordHash);
    if (!valid) return res.status(400).json({ message: 'Current password is incorrect' });
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await User.update(req.user.userId, { passwordHash });
    res.json({ message: 'Password updated successfully' });
  } catch (err) { 
    res.status(500).json({ message: err.message }); 
  }
};

export const changePasswordForUser = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await User.update(req.params.id, { passwordHash });
    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};