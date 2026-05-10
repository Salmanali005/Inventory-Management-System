import { connectDB, sql } from '../config/db.js';

const Product = {
  async findAll({ categoryId, supplierId, isActive } = {}) {
    const pool = await connectDB();
    const req = pool.request();
    let where = 'WHERE 1=1';
    if (categoryId !== undefined) { req.input('CategoryID', sql.Int, categoryId); where += ' AND p.CategoryID = @CategoryID'; }
    if (supplierId !== undefined) { req.input('SupplierID', sql.Int, supplierId); where += ' AND p.SupplierID = @SupplierID'; }
    if (isActive !== undefined) { req.input('IsActive', sql.Bit, isActive); where += ' AND p.IsActive = @IsActive'; }

    const result = await req.query(`
      SELECT p.*, c.CategoryName, s.SupplierName
      FROM Products p
      LEFT JOIN Categories c ON c.CategoryID = p.CategoryID
      LEFT JOIN Suppliers s ON s.SupplierID = p.SupplierID
      ${where}
    `);
    return result.recordset;
  },

  async findById(id) {
    const pool = await connectDB();
    const result = await pool.request()
      .input('ProductID', sql.Int, id)
      .query(`
        SELECT p.*, c.CategoryName, s.SupplierName
        FROM Products p
        LEFT JOIN Categories c ON c.CategoryID = p.CategoryID
        LEFT JOIN Suppliers s ON s.SupplierID = p.SupplierID
        WHERE p.ProductID = @ProductID
      `);
    return result.recordset[0];
  },

  async create({ ProductName, SKU, CategoryID, SupplierID, CostPrice, SellingPrice }) {
    const pool = await connectDB();
    const result = await pool.request()
      .input('ProductName', sql.VarChar, ProductName)
      .input('SKU', sql.VarChar, SKU)
      .input('CategoryID', sql.Int, CategoryID)
      .input('SupplierID', sql.Int, SupplierID)
      .input('CostPrice', sql.Decimal(10,2), CostPrice)
      .input('SellingPrice', sql.Decimal(10,2), SellingPrice)
      .query(`
        INSERT INTO Products (ProductName, SKU, CategoryID, SupplierID, CostPrice, SellingPrice)
        OUTPUT INSERTED.*
        VALUES (@ProductName, @SKU, @CategoryID, @SupplierID, @CostPrice, @SellingPrice)
      `);
    return result.recordset[0];
  },

  async update(id, { productName, sku, categoryId, supplierId, costPrice, sellingPrice, price, isActive }) {
  const pool = await connectDB();
  
  let updates = [];
  const request = pool.request();
  request.input('ProductID', sql.Int, id);
  
  const finalSellingPrice = sellingPrice !== undefined ? sellingPrice : price;
  
  if (productName !== undefined) {
    updates.push('ProductName = @ProductName');
    request.input('ProductName', sql.VarChar, productName);
  }
  if (sku !== undefined) {
    updates.push('SKU = @SKU');
    request.input('SKU', sql.VarChar, sku);
  }
  if (categoryId !== undefined) {
    updates.push('CategoryID = @CategoryID');
    request.input('CategoryID', sql.Int, categoryId);
  }
  if (supplierId !== undefined) {
    updates.push('SupplierID = @SupplierID');
    request.input('SupplierID', sql.Int, supplierId);
  }
  if (costPrice !== undefined) {
    updates.push('CostPrice = @CostPrice');
    request.input('CostPrice', sql.Decimal(10,2), costPrice);
  }
  if (finalSellingPrice !== undefined) {
    updates.push('SellingPrice = @SellingPrice');
    request.input('SellingPrice', sql.Decimal(10,2), finalSellingPrice);
  }
  if (isActive !== undefined) {
    updates.push('IsActive = @IsActive');
    request.input('IsActive', sql.Bit, isActive);
  }
  
  if (updates.length === 0) {
    return this.findById(id);
  }
  
  const result = await request.query(`
    UPDATE Products SET
      ${updates.join(', ')}
    OUTPUT INSERTED.*
    WHERE ProductID = @ProductID
  `);
  
  return result.recordset[0];
},

  async delete(id) {
    const pool = await connectDB();
    
    const checkResult = await pool.request()
      .input('ProductID', sql.Int, id)
      .query(`
        SELECT 
          (SELECT COUNT(*) FROM OrderItems WHERE ProductID = @ProductID) as OrderCount,
          (SELECT COUNT(*) FROM Inventory WHERE ProductID = @ProductID) as InventoryCount
      `);
    
    const orderCount = checkResult.recordset[0]?.OrderCount || 0;
    const inventoryCount = checkResult.recordset[0]?.InventoryCount || 0;
    
    if (orderCount > 0 || inventoryCount > 0) {
      throw new Error(`Cannot delete product. It is referenced in ${orderCount} order(s) and ${inventoryCount} inventory record(s). Deactivate instead.`);
    }
    
    await pool.request()
      .input('ProductID', sql.Int, id)
      .query(`DELETE FROM Products WHERE ProductID = @ProductID`);
  },
};

export default Product;