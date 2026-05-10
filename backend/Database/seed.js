import sql from "mssql";
import bcrypt from "bcryptjs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "../.env") });

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  port: parseInt(process.env.DB_PORT),
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

async function seed() {
  let pool;
  try {
    console.log("Connecting to database...");
    pool = await sql.connect(dbConfig);
    console.log("✅ Connected!");

    console.log("Clearing existing data...");
    
    await pool.request().query(`
  DELETE FROM InventoryTransactions;
  DELETE FROM Returns;
  DELETE FROM Payments;
  DELETE FROM OrderItems;
  DELETE FROM Orders;
  DELETE FROM Inventory;
  DELETE FROM Products;
  DELETE FROM Staff;
  DELETE FROM Users;
  DELETE FROM Customers;
  DELETE FROM Warehouses;
  DELETE FROM Suppliers;
  DELETE FROM Categories;
  DELETE FROM TransactionTypes;
  DELETE FROM PaymentStatuses;
  DELETE FROM OrderStatuses;
  DELETE FROM Roles;

  DBCC CHECKIDENT ('Categories', RESEED, 0);
  DBCC CHECKIDENT ('Suppliers', RESEED, 0);
  DBCC CHECKIDENT ('Warehouses', RESEED, 0);
  DBCC CHECKIDENT ('Customers', RESEED, 0);
  DBCC CHECKIDENT ('Roles', RESEED, 0);
  DBCC CHECKIDENT ('OrderStatuses', RESEED, 0);
  DBCC CHECKIDENT ('PaymentStatuses', RESEED, 0);
  DBCC CHECKIDENT ('TransactionTypes', RESEED, 0);
  DBCC CHECKIDENT ('Users', RESEED, 0);
  DBCC CHECKIDENT ('Staff', RESEED, 0);
  DBCC CHECKIDENT ('Products', RESEED, 0);
  DBCC CHECKIDENT ('Orders', RESEED, 0);
  DBCC CHECKIDENT ('OrderItems', RESEED, 0);
  DBCC CHECKIDENT ('Payments', RESEED, 0);
  DBCC CHECKIDENT ('Returns', RESEED, 0);
  DBCC CHECKIDENT ('InventoryTransactions', RESEED, 0);
`);

    console.log("Seeding Roles...");
    await pool.request().query(`
      INSERT INTO Roles (RoleName, Description) VALUES
      ('Admin', 'Full system access'),
      ('Manager', 'Management access'),
      ('Staff', 'Basic access')
    `);

    console.log("Seeding OrderStatuses...");
    await pool.request().query(`
      INSERT INTO OrderStatuses (StatusName, SortOrder) VALUES
      ('Pending', 0),
      ('Confirmed', 1),
      ('Shipped', 2),
      ('Delivered', 3),
      ('Cancelled', 4),
      ('Returned', 5)
    `);

    console.log("Seeding PaymentStatuses...");
    await pool.request().query(`
      INSERT INTO PaymentStatuses (StatusName) VALUES
      ('Pending'),
      ('Completed'),
      ('Failed'),
      ('Refunded')
    `);

    console.log("Seeding TransactionTypes...");
    await pool.request().query(`
      INSERT INTO TransactionTypes (TypeName, IsAddition, Description) VALUES
      ('Purchase', 1, 'Stock received from supplier'),
      ('Sale', 0, 'Stock sold to customer'),
      ('Return', 1, 'Stock returned by customer'),
      ('Adjustment', 0, 'Manual stock adjustment'),
      ('Transfer', 0, 'Stock moved between warehouses')
    `);

    console.log("Seeding Categories...");
    await pool.request().query(`
      INSERT INTO Categories (CategoryName, Description) VALUES
      ('Electronics', 'Electronic devices and gadgets'),
      ('Clothing', 'Apparel and footwear'),
      ('Home & Garden', 'Household items and gardening tools'),
      ('Sports & Outdoors', 'Sports equipment and outdoor gear'),
      ('Books & Media', 'Books, DVDs, and digital media')
    `);

    console.log("Seeding Suppliers...");
    await pool.request().query(`
      INSERT INTO Suppliers (SupplierName, Phone, Email, Address) VALUES
      ('TechWorld Supplies', '1-800-123-4567', 'info@techworld.com', '123 Tech Avenue, Silicon Valley, CA'),
      ('Fashion Imports Inc', '1-800-234-5678', 'contact@fashionimports.com', '456 Style Street, New York, NY'),
      ('Global Home Solutions', '1-800-345-6789', 'sales@globalhome.com', '789 Home Lane, Austin, TX'),
      ('Sports & Adventure Co', '1-800-456-7890', 'support@sportsadventure.com', '321 Sport Boulevard, Denver, CO'),
      ('Digital Publishers Ltd', '1-800-567-8901', 'info@digitalpub.com', '654 Media Drive, Los Angeles, CA')
    `);

    console.log("Seeding Warehouses...");
    await pool.request().query(`
      INSERT INTO Warehouses (WarehouseName, Location) VALUES
      ('Main Warehouse', 'New York, NY'),
      ('Central Hub', 'Chicago, IL'),
      ('West Coast Depot', 'Los Angeles, CA'),
      ('Southern Storage', 'Atlanta, GA')
    `);

    console.log("Seeding Customers...");
    await pool.request().query(`
      INSERT INTO Customers (CustomerName, Phone, Email, Address) VALUES
      ('John Smith', '555-0101', 'john.smith@email.com', '111 Main St, New York, NY'),
      ('Sarah Johnson', '555-0102', 'sarah.j@email.com', '222 Oak Ave, Los Angeles, CA'),
      ('Mike Davis', '555-0103', 'mike.davis@email.com', '333 Elm St, Chicago, IL'),
      ('Emily Wilson', '555-0104', 'emily.w@email.com', '444 Pine Rd, Houston, TX'),
      ('Robert Brown', '555-0105', 'rbrown@email.com', '555 Maple Dr, Phoenix, AZ'),
      ('Jennifer Lee', '555-0106', 'jlee@email.com', '666 Cedar Ln, Philadelphia, PA'),
      ('William Martinez', '555-0107', 'wmartinez@email.com', '777 Birch Way, San Antonio, TX'),
      ('Lisa Anderson', '555-0108', 'landerson@email.com', '888 Spruce St, San Diego, CA')
    `);

    console.log("Seeding Users...");
    const saltRounds = 10;

    const adminRole = await pool.request().query(`SELECT RoleID FROM Roles WHERE RoleName = 'Admin'`);
    const managerRole = await pool.request().query(`SELECT RoleID FROM Roles WHERE RoleName = 'Manager'`);
    const staffRole = await pool.request().query(`SELECT RoleID FROM Roles WHERE RoleName = 'Staff'`);

    const adminRoleId = adminRole.recordset[0].RoleID;
    const managerRoleId = managerRole.recordset[0].RoleID;
    const staffRoleId = staffRole.recordset[0].RoleID;

    const users = [
      { username: "admin",   email: "admin@ims.local",             password: process.env.SEED_ADMIN_PASSWORD   || "admin123",   roleId: adminRoleId   },
      { username: "manager", email: "manager@ims.local",           password: process.env.SEED_MANAGER_PASSWORD || "manager123", roleId: managerRoleId },
      { username: "staff1",  email: "staff1@ims.local",            password: process.env.SEED_STAFF_PASSWORD   || "staff123",   roleId: staffRoleId   },
      { username: "alice",   email: "alice.cooper@company.com",    password: process.env.SEED_ALICE_PASSWORD   || "alice123",   roleId: managerRoleId },
      { username: "emma",    email: "emma.taylor@company.com",     password: process.env.SEED_EMMA_PASSWORD    || "emma123",    roleId: managerRoleId },
    ];

    for (const user of users) {
      const hashedPassword = await bcrypt.hash(user.password, saltRounds);
      await pool.request()
        .input("username", sql.VarChar, user.username)
        .input("email",    sql.VarChar, user.email)
        .input("hash",     sql.VarChar, hashedPassword)
        .input("roleId",   sql.Int,     user.roleId)
        .query(`
          INSERT INTO Users (Username, Email, PasswordHash, RoleID)
          VALUES (@username, @email, @hash, @roleId)
        `);
    }

    console.log("Seeding Staff...");

    const aliceUser = await pool.request().query(`SELECT UserID FROM Users WHERE Username = 'alice'`);
    const emmaUser  = await pool.request().query(`SELECT UserID FROM Users WHERE Username = 'emma'`);

    const aliceId = aliceUser.recordset[0]?.UserID ?? null;
    const emmaId  = emmaUser.recordset[0]?.UserID  ?? null;

    const staffMembers = [
      { name: "Alice Cooper", roleId: managerRoleId, phone: "555-1001", email: "alice.cooper@company.com", hireDate: "2022-01-15", userId: aliceId },
      { name: "Bob Johnson",  roleId: staffRoleId,   phone: "555-1002", email: "bob.johnson@company.com",  hireDate: "2022-06-20", userId: null    },
      { name: "Carol White",  roleId: staffRoleId,   phone: "555-1003", email: "carol.white@company.com",  hireDate: "2023-03-10", userId: null    },
      { name: "David Lee",    roleId: staffRoleId,   phone: "555-1004", email: "david.lee@company.com",    hireDate: "2023-01-05", userId: null    },
      { name: "Emma Taylor",  roleId: managerRoleId, phone: "555-1005", email: "emma.taylor@company.com",  hireDate: "2022-11-12", userId: emmaId  },
    ];

    for (const s of staffMembers) {
      await pool.request()
        .input("name",     sql.VarChar, s.name)
        .input("roleId",   sql.Int,     s.roleId)
        .input("phone",    sql.VarChar, s.phone)
        .input("email",    sql.VarChar, s.email)
        .input("hireDate", sql.Date,    s.hireDate)
        .input("userId",   sql.Int,     s.userId)
        .query(`
          INSERT INTO Staff (StaffName, RoleID, Phone, Email, HireDate, UserID)
          VALUES (@name, @roleId, @phone, @email, @hireDate, @userId)
        `);
    }

    console.log("Seeding Products...");
    await pool.request().query(`
      INSERT INTO Products (ProductName, SKU, CategoryID, SupplierID, CostPrice, SellingPrice, IsActive) VALUES
      ('Laptop Pro 15',    'SKU-001', 1, 1,  600.00,  999.99, 1),
      ('Wireless Mouse',   'SKU-002', 1, 1,   15.00,   29.99, 1),
      ('USB-C Cable',      'SKU-003', 1, 1,    3.50,   12.99, 1),
      ('Cotton T-Shirt',   'SKU-004', 2, 2,    8.00,   24.99, 1),
      ('Denim Jeans',      'SKU-005', 2, 2,   25.00,   79.99, 1),
      ('Running Shoes',    'SKU-006', 2, 2,   35.00,   99.99, 1),
      ('LED Floor Lamp',   'SKU-007', 3, 3,   40.00,   89.99, 1),
      ('Garden Tool Set',  'SKU-008', 3, 3,   50.00,  129.99, 1),
      ('Yoga Mat',         'SKU-009', 4, 4,   20.00,   59.99, 1),
      ('Tennis Racket',    'SKU-010', 4, 4,   80.00,  199.99, 1),
      ('Bestseller Novel', 'SKU-011', 5, 5,   12.00,   24.99, 1),
      ('Programming Guide','SKU-012', 5, 5,   40.00,   79.99, 1)
    `);

    const staffRecords = await pool.request().query(`
      SELECT StaffID FROM Staff ORDER BY StaffID
    `);
    const staffIds = staffRecords.recordset.map(s => s.StaffID);

    console.log("Seeding Orders...");
    await pool.request().query(`
      INSERT INTO Orders (CustomerID, StaffID, OrderDate, OrderStatusID, DiscountAmount, TaxRate) VALUES
      (1, ${staffIds[0]}, '2024-01-10', 4, 0.00, 0.0000),
      (2, ${staffIds[2]}, '2024-01-12', 4, 0.00, 0.0000),
      (3, ${staffIds[0]}, '2024-01-15', 3, 0.00, 0.0000),
      (4, ${staffIds[1]}, '2024-01-18', 2, 0.00, 0.0000),
      (5, ${staffIds[2]}, '2024-01-20', 4, 0.00, 0.0000),
      (6, ${staffIds[0]}, '2024-01-22', 1, 0.00, 0.0000),
      (7, ${staffIds[1]}, '2024-02-01', 4, 0.00, 0.0000),
      (8, ${staffIds[2]}, '2024-02-05', 2, 0.00, 0.0000)
    `);

    console.log("Seeding OrderItems...");
const orderRecords = await pool.request().query(`SELECT OrderID FROM Orders ORDER BY OrderID`);
const orderIds = orderRecords.recordset.map(o => o.OrderID);

await pool.request().query(`
  INSERT INTO OrderItems (OrderID, ProductID, Quantity, UnitPrice) VALUES
  (${orderIds[0]},  1,  1,  999.99),
  (${orderIds[0]},  2,  1,   29.99),
  (${orderIds[1]},  4,  2,   24.99),
  (${orderIds[1]}, 11,  5,   24.99),
  (${orderIds[2]},  1,  1,  999.99),
  (${orderIds[2]}, 12,  3,   79.99),
  (${orderIds[3]},  6,  1,   99.99),
  (${orderIds[3]},  9,  1,   89.99),
  (${orderIds[4]}, 10,  1,  199.99),
  (${orderIds[4]},  5,  1,   79.99),
  (${orderIds[5]},  7,  5,   89.99),
  (${orderIds[5]},  8,  2,  129.99),
  (${orderIds[6]},  3, 10,   12.99),
  (${orderIds[6]},  4,  3,   24.99),
  (${orderIds[7]},  2,  8,   29.99),
  (${orderIds[7]},  6,  2,   99.99)
`);

    console.log("Seeding Inventory...");
    await pool.request().query(`
      INSERT INTO Inventory (ProductID, WarehouseID, Quantity, ReorderLevel) VALUES
      ( 1, 1,  45, 10),
      ( 1, 2,  30, 10),
      ( 2, 1, 200, 50),
      ( 2, 3, 150, 50),
      ( 3, 1, 500,100),
      ( 4, 2, 300, 75),
      ( 5, 2, 150, 40),
      ( 6, 3, 120, 30),
      ( 7, 4,  80, 20),
      ( 8, 4,  60, 15),
      ( 9, 1, 250, 60),
      (10, 3,  90, 20),
      (11, 2, 180, 45),
      (12, 1,  75, 20)
    `);

    console.log("Seeding Payments...");
    await pool.request().query(`
      INSERT INTO Payments (OrderID, PaymentDate, PaymentMethod, Amount, PaymentStatusID) VALUES
      (1, '2024-01-10', 'Credit Card', 1029.97, 2),
      (2, '2024-01-13', 'Debit Card',   249.98, 2),
      (3, '2024-01-15', 'Credit Card', 1299.97, 1),
      (4, '2024-01-19', 'PayPal',       189.98, 2),
      (5, '2024-01-21', 'Credit Card',  359.97, 2),
      (6, '2024-01-23', 'Debit Card',   899.97, 1),
      (7, '2024-02-02', 'Credit Card',  449.97, 2),
      (8, '2024-02-06', 'PayPal',       599.96, 1)
    `);

    console.log("Seeding Returns...");
    await pool.request().query(`
      INSERT INTO Returns (OrderItemID, ReturnDate, Quantity, Reason) VALUES
      (2, '2024-01-15', 1, 'Defective'),
      (8, '2024-01-28', 1, 'Wrong size'),
      (10,'2024-02-02', 1, 'Changed mind')
    `);

    console.log("\n✅ Database seeded successfully!");

  } catch (err) {
    console.error("❌ Seeding failed:", err.message);
    process.exit(1);
  } finally {
    if (pool) {
      await pool.close();
      console.log("Connection closed.");
    }
  }
}

seed();