import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { connectDB, sql } from '../config/db.js';

export const register = async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password)
      return res.status(400).json({ message: 'Username, email and password are required' });

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail))
      return res.status(400).json({ message: 'Invalid email format' });

    const allowedRoles = ['Admin', 'Manager', 'Staff'];
    const assignedRole = role && allowedRoles.includes(role) ? role : 'Staff';
    
    const roleId = await User.getRoleId(assignedRole);
    if (!roleId) return res.status(400).json({ message: 'Invalid role' });

    const existing = await User.findByEmail(cleanEmail);
    if (existing) return res.status(409).json({ message: 'Email already in use' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ username: cleanUsername, email: cleanEmail, passwordHash, roleId });

    const pool = await connectDB();
    await pool.request()
      .input('StaffName', sql.VarChar, cleanUsername)
      .input('RoleID', sql.Int, roleId)
      .input('Email', sql.VarChar, cleanEmail)
      .input('UserID', sql.Int, user.UserID)
      .query(`
        INSERT INTO Staff (StaffName, RoleID, Email, UserID, HireDate)
        VALUES (@StaffName, @RoleID, @Email, @UserID, GETDATE())
      `);

    res.status(201).json({ message: 'User registered', user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const login = async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log('1. Login attempt for:', username);

    const user = await User.findByUsername(username.trim());
    console.log('2. User found:', user ? 'Yes' : 'No');
    console.log('3. User data:', user);

    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.PasswordHash);
    console.log('4. Password valid:', valid);

    if (!valid) return res.status(401).json({ message: 'Invalid credentials' });

    if (!user.IsActive) return res.status(403).json({ message: 'Account is deactivated' });

    const token = jwt.sign(
      { userId: user.UserID, username: user.Username, role: user.RoleName },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    console.log('5. Login successful for:', username);
    res.json({ token, user: { id: user.UserID, username: user.Username, email: user.Email, role: user.RoleName } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: err.message });
  }
};

export const logout = async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      User.updateLastLogin(decoded.userId).catch(() => {});
    }
    res.json({ message: 'Logged out successfully' });
  } catch {
    res.json({ message: 'Logged out successfully' });
  }
};

export const me = async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer '))
      return res.status(401).json({ message: 'No token provided' });

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!user.IsActive) return res.status(403).json({ message: 'Account is deactivated' });

    res.json({ id: user.UserID, username: user.Username, email: user.Email, role: user.RoleName });
  } catch (err) {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};

