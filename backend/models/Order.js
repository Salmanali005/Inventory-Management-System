import { connectDB, sql } from '../config/db.js';

const Order = {
  async findAll({ status, customerId } = {}) {
    const pool = await connectDB();
    const req = pool.request();
    let where = 'WHERE 1=1';
    
    if (status) { 
      req.input('StatusName', sql.VarChar, status);
      where += ' AND os.StatusName = @StatusName';
    }
    if (customerId) { 
      req.input('CustomerID', sql.Int, customerId);
      where += ' AND o.CustomerID = @CustomerID';
    }

    const result = await req.query(`
      SELECT 
        o.OrderID, 
        o.CustomerID, 
        o.StaffID, 
        o.OrderDate, 
        o.OrderStatusID,
        o.DiscountAmount, 
        o.TaxRate,
        c.CustomerName, 
        s.StaffName, 
        os.StatusName AS Status,
        ISNULL(v.TotalAmount, 0) AS TotalAmount
      FROM Orders o
      LEFT JOIN Customers c ON c.CustomerID = o.CustomerID
      LEFT JOIN Staff s ON s.StaffID = o.StaffID
      LEFT JOIN OrderStatuses os ON os.StatusID = o.OrderStatusID
      LEFT JOIN vw_OrderTotals v ON v.OrderID = o.OrderID
      ${where}
      ORDER BY o.OrderDate DESC
    `);
    return result.recordset;
  },

  async findById(id) {
    const pool = await connectDB();
    const orderResult = await pool.request()
      .input('OrderID', sql.Int, id)
      .query(`
        SELECT 
          o.*, 
          c.CustomerName, 
          s.StaffName, 
          os.StatusName AS Status,
          ISNULL(v.TotalAmount, 0) AS TotalAmount
        FROM Orders o
        LEFT JOIN Customers c ON c.CustomerID = o.CustomerID
        LEFT JOIN Staff s ON s.StaffID = o.StaffID
        LEFT JOIN OrderStatuses os ON os.StatusID = o.OrderStatusID
        LEFT JOIN vw_OrderTotals v ON v.OrderID = o.OrderID
        WHERE o.OrderID = @OrderID
      `);

    const itemsResult = await pool.request()
      .input('OrderID', sql.Int, id)
      .query(`
        SELECT oi.*, p.ProductName, p.SKU
        FROM OrderItems oi
        JOIN Products p ON p.ProductID = oi.ProductID
        WHERE oi.OrderID = @OrderID
      `);

    const order = orderResult.recordset[0];
    if (order) order.items = itemsResult.recordset;
    return order;
  },

  async create({ customerId, staffId, discountAmount = 0, taxRate = 0, createdByUserId, items }) {
    const pool = await connectDB();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const orderResult = await transaction.request()
        .input('CustomerID', sql.Int, customerId)
        .input('StaffID', sql.Int, staffId)
        .input('DiscountAmount', sql.Decimal(10,2), discountAmount)
        .input('TaxRate', sql.Decimal(5,4), taxRate)
        .input('CreatedByUserID', sql.Int, createdByUserId)
        .query(`
          INSERT INTO Orders (CustomerID, StaffID, DiscountAmount, TaxRate, CreatedByUserID)
          OUTPUT INSERTED.OrderID
          VALUES (@CustomerID, @StaffID, @DiscountAmount, @TaxRate, @CreatedByUserID)
        `);

      const orderId = orderResult.recordset[0].OrderID;

      for (const item of items) {
        await transaction.request()
          .input('OrderID', sql.Int, orderId)
          .input('ProductID', sql.Int, item.productId)
          .input('Quantity', sql.Int, item.quantity)
          .input('UnitPrice', sql.Decimal(10,2), item.unitPrice)
          .query(`
            INSERT INTO OrderItems (OrderID, ProductID, Quantity, UnitPrice)
            VALUES (@OrderID, @ProductID, @Quantity, @UnitPrice)
          `);

        await transaction.request()
          .input('ProductID', sql.Int, item.productId)
          .input('Quantity', sql.Int, item.quantity)
          .query(`
            UPDATE Inventory SET
              Quantity = Quantity - @Quantity,
              LastUpdated = GETDATE()
            WHERE ProductID = @ProductID
          `);

        const typeResult = await transaction.request()
          .query(`SELECT TypeID FROM TransactionTypes WHERE TypeName = 'Sale'`);
        const typeId = typeResult.recordset[0]?.TypeID;

        await transaction.request()
          .input('ProductID', sql.Int, item.productId)
          .input('Quantity', sql.Int, item.quantity)
          .input('ReferenceID', sql.Int, orderId)
          .input('CreatedByUserID', sql.Int, createdByUserId)
          .input('TypeID', sql.Int, typeId)
          .query(`
            INSERT INTO InventoryTransactions (ProductID, WarehouseID, Quantity, TypeID, ReferenceID, CreatedByUserID)
            SELECT @ProductID, WarehouseID, @Quantity, @TypeID, @ReferenceID, @CreatedByUserID
            FROM Inventory WHERE ProductID = @ProductID
          `);
      }

      await transaction.commit();
      return this.findById(orderId);
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },

  async updateStatus(id, statusName) {
    const pool = await connectDB();
    const statusResult = await pool.request()
      .input('StatusName', sql.VarChar, statusName)
      .query(`SELECT StatusID FROM OrderStatuses WHERE StatusName = @StatusName`);
    
    const statusId = statusResult.recordset[0]?.StatusID;
    if (!statusId) throw new Error(`Invalid status: ${statusName}`);

    await pool.request()
      .input('OrderID', sql.Int, id)
      .input('OrderStatusID', sql.Int, statusId)
      .query(`
        UPDATE Orders SET OrderStatusID = @OrderStatusID
        WHERE OrderID = @OrderID
      `);
    
    return this.findById(id);
  },
};

export default Order;