import { connectDB, sql } from '../config/db.js';

const User = {
  async findAll() {
    try {
      const pool = await connectDB();
      const result = await pool.request().query(`
        SELECT u.UserID, u.Username, u.Email, u.RoleID, r.RoleName, u.IsActive, u.CreatedAt 
        FROM Users u
        LEFT JOIN Roles r ON r.RoleID = u.RoleID
      `);
      return result.recordset;
    } catch (err) {
      console.error('User.findAll error:', err);
      return [];
    }
  },

  async findById(id) {
    const pool = await connectDB();
    const result = await pool.request()
      .input('UserID', sql.Int, id)
      .query(`
        SELECT u.UserID, u.Username, u.Email, u.RoleID, r.RoleName, u.IsActive, u.CreatedAt 
        FROM Users u
        LEFT JOIN Roles r ON r.RoleID = u.RoleID
        WHERE u.UserID = @UserID
      `);
    return result.recordset[0];
  },

  async findByUsername(username) {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Username', sql.VarChar, username)
      .query(`
        SELECT u.*, r.RoleName 
        FROM Users u
        LEFT JOIN Roles r ON r.RoleID = u.RoleID
        WHERE u.Username = @Username
      `);
    return result.recordset[0];
  },

  async findByEmail(email) {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Email', sql.VarChar, email)
      .query(`
        SELECT u.*, r.RoleName 
        FROM Users u
        LEFT JOIN Roles r ON r.RoleID = u.RoleID
        WHERE u.Email = @Email
      `);
    return result.recordset[0];
  },

  async create({ username, email, passwordHash, roleId }) {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Username', sql.VarChar, username)
      .input('Email', sql.VarChar, email)
      .input('PasswordHash', sql.VarChar, passwordHash)
      .input('RoleID', sql.Int, roleId)
      .query(`
        INSERT INTO Users (Username, Email, PasswordHash, RoleID)
        OUTPUT INSERTED.UserID, INSERTED.Username, INSERTED.Email, INSERTED.RoleID, INSERTED.CreatedAt
        VALUES (@Username, @Email, @PasswordHash, @RoleID)
      `);
    return result.recordset[0];
  },

  async update(id, { username, email, roleId, isActive }) {
    const pool = await connectDB();
    const result = await pool.request()
      .input('UserID', sql.Int, id)
      .input('Username', sql.VarChar, username)
      .input('Email', sql.VarChar, email)
      .input('RoleID', sql.Int, roleId)
      .input('IsActive', sql.Bit, isActive)
      .query(`
        UPDATE Users SET
          Username = COALESCE(@Username, Username),
          Email = COALESCE(@Email, Email),
          RoleID = COALESCE(@RoleID, RoleID),
          IsActive = COALESCE(@IsActive, IsActive)
        OUTPUT INSERTED.UserID, INSERTED.Username, INSERTED.Email, INSERTED.RoleID, INSERTED.IsActive
        WHERE UserID = @UserID
      `);
    return result.recordset[0];
  },

  async delete(id) {
    const pool = await connectDB();
    const staffCheck = await pool.request()
      .input('UserID', sql.Int, id)
      .query(`SELECT StaffID FROM Staff WHERE UserID = @UserID`);
    
    if (staffCheck.recordset.length > 0) {
      throw new Error('Cannot delete user that is linked to Staff. Remove Staff link first.');
    }
    
    await pool.request()
      .input('UserID', sql.Int, id)
      .query(`DELETE FROM Users WHERE UserID = @UserID`);
  },

  async updateLastLogin(userId) {
    const pool = await connectDB();
    await pool.request()
      .input('UserID', sql.Int, userId)
      .query(`UPDATE Users SET LastLogin = GETDATE() WHERE UserID = @UserID`);
  },

  async getRoleId(roleName) {
    const pool = await connectDB();
    const result = await pool.request()
      .input('RoleName', sql.VarChar, roleName)
      .query(`SELECT RoleID FROM Roles WHERE RoleName = @RoleName`);
    return result.recordset[0]?.RoleID;
  }
};

export default User;