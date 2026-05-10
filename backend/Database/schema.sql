Create Database normalizedIMS
GO
use normalizedIMS
GO
-- Table: Categories
CREATE TABLE Categories (
    CategoryID INT IDENTITY(1,1) PRIMARY KEY,
    CategoryName VARCHAR(100) NOT NULL,
    Description VARCHAR(255)
);

-- Table: Suppliers
CREATE TABLE Suppliers (
    SupplierID INT IDENTITY(1,1) PRIMARY KEY,
    SupplierName VARCHAR(100) NOT NULL,
    Phone VARCHAR(20),
    Email VARCHAR(100),
    Address VARCHAR(200),
    CreatedAt DATETIME DEFAULT GETDATE()
);

-- Table: Warehouses
CREATE TABLE Warehouses (
    WarehouseID INT IDENTITY(1,1) PRIMARY KEY,
    WarehouseName VARCHAR(100) NOT NULL,
    Location VARCHAR(200)
);

-- Table: Roles
CREATE TABLE Roles (
    RoleID INT IDENTITY(1,1) PRIMARY KEY,
    RoleName VARCHAR(50) NOT NULL UNIQUE,
    Description VARCHAR(255)
);

-- Table: Users
CREATE TABLE Users (
    UserID INT IDENTITY(1,1) PRIMARY KEY,
    Username VARCHAR(100) NOT NULL UNIQUE,
    Email VARCHAR(100) NOT NULL UNIQUE,
    PasswordHash VARCHAR(255) NOT NULL,
    RoleID INT NOT NULL,
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (RoleID) REFERENCES Roles(RoleID)
);

-- Table: Staff
CREATE TABLE Staff (
    StaffID INT IDENTITY(1,1) PRIMARY KEY,
    StaffName VARCHAR(100),
    RoleID INT NULL,
    Phone VARCHAR(20),
    Email VARCHAR(100),
    HireDate DATE,
    UserID INT NULL UNIQUE,
    FOREIGN KEY (RoleID) REFERENCES Roles(RoleID),
    FOREIGN KEY (UserID) REFERENCES Users(UserID) ON DELETE SET NULL
);

-- Table: Products
CREATE TABLE Products (
    ProductID INT IDENTITY(1,1) PRIMARY KEY,
    ProductName VARCHAR(100) NOT NULL,
    SKU VARCHAR(50) UNIQUE,
    CategoryID INT,
    SupplierID INT,
    CostPrice DECIMAL(10,2) CHECK (CostPrice >= 0),
    SellingPrice DECIMAL(10,2) CHECK (SellingPrice >= 0),
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (CategoryID) REFERENCES Categories(CategoryID),
    FOREIGN KEY (SupplierID) REFERENCES Suppliers(SupplierID)
);

-- Table: Inventory
CREATE TABLE Inventory (
    InventoryID INT IDENTITY(1,1) PRIMARY KEY,
    ProductID INT NOT NULL,
    WarehouseID INT NOT NULL,
    Quantity INT DEFAULT 0,
    ReorderLevel INT DEFAULT 5,
    LastUpdated DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (ProductID) REFERENCES Products(ProductID),
    FOREIGN KEY (WarehouseID) REFERENCES Warehouses(WarehouseID),
    UNIQUE (ProductID, WarehouseID)
);

-- Table: Customers
CREATE TABLE Customers (
    CustomerID INT IDENTITY(1,1) PRIMARY KEY,
    CustomerName VARCHAR(100) NOT NULL,
    Phone VARCHAR(20),
    Email VARCHAR(100),
    Address VARCHAR(200),
    CreatedAt DATETIME DEFAULT GETDATE()
);

-- Table: OrderStatuses
CREATE TABLE OrderStatuses (
    StatusID INT IDENTITY(1,1) PRIMARY KEY,
    StatusName VARCHAR(20) NOT NULL UNIQUE,
    SortOrder INT DEFAULT 0,
    Description VARCHAR(100)
);


-- Table: Orders
CREATE TABLE Orders (
    OrderID INT IDENTITY(1,1) PRIMARY KEY,
    CustomerID INT,
    StaffID INT,
    OrderDate DATETIME DEFAULT GETDATE(),
    OrderStatusID INT NOT NULL DEFAULT 1,
    DiscountAmount DECIMAL(10,2) DEFAULT 0.00 CHECK (DiscountAmount >= 0),
    TaxRate DECIMAL(5,4) DEFAULT 0.0000 CHECK (TaxRate BETWEEN 0 AND 1),
    CreatedByUserID INT NULL,
    FOREIGN KEY (CustomerID) REFERENCES Customers(CustomerID),
    FOREIGN KEY (StaffID) REFERENCES Staff(StaffID),
    FOREIGN KEY (OrderStatusID) REFERENCES OrderStatuses(StatusID),
    FOREIGN KEY (CreatedByUserID) REFERENCES Users(UserID)
);

-- Table: OrderItems
CREATE TABLE OrderItems (
    OrderItemID INT IDENTITY(1,1) PRIMARY KEY,
    OrderID INT NOT NULL,
    ProductID INT NOT NULL,
    Quantity INT NOT NULL,
    UnitPrice DECIMAL(10,2) NOT NULL,
    SubTotal AS (Quantity * UnitPrice),
    FOREIGN KEY (OrderID) REFERENCES Orders(OrderID),
    FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
);

-- Table: PaymentStatuses
CREATE TABLE PaymentStatuses (
    StatusID INT IDENTITY(1,1) PRIMARY KEY,
    StatusName VARCHAR(20) NOT NULL UNIQUE
);

-- Table: Payments
CREATE TABLE Payments (
    PaymentID INT IDENTITY(1,1) PRIMARY KEY,
    OrderID INT,
    PaymentDate DATETIME DEFAULT GETDATE(),
    PaymentMethod VARCHAR(50),
    Amount DECIMAL(10,2),
    PaymentStatusID INT NOT NULL DEFAULT 1,
    FOREIGN KEY (OrderID) REFERENCES Orders(OrderID),
    FOREIGN KEY (PaymentStatusID) REFERENCES PaymentStatuses(StatusID)
);

-- Table: Returns
CREATE TABLE Returns (
    ReturnID INT IDENTITY(1,1) PRIMARY KEY,
    OrderItemID INT,
    ReturnDate DATETIME DEFAULT GETDATE(),
    Quantity INT,
    Reason VARCHAR(255),
    FOREIGN KEY (OrderItemID) REFERENCES OrderItems(OrderItemID)
);

-- Table: TransactionTypes
CREATE TABLE TransactionTypes (
    TypeID INT IDENTITY(1,1) PRIMARY KEY,
    TypeName VARCHAR(20) NOT NULL UNIQUE,
    IsAddition BIT NOT NULL,
    Description VARCHAR(100)
);

-- Table: InventoryTransactions
CREATE TABLE InventoryTransactions (
    TransactionID INT IDENTITY(1,1) PRIMARY KEY,
    ProductID INT,
    WarehouseID INT,
    Quantity INT NOT NULL,
    TypeID INT NOT NULL,
    ReferenceID INT,
    TransactionDate DATETIME DEFAULT GETDATE(),
    CreatedByUserID INT NULL,
    FOREIGN KEY (ProductID) REFERENCES Products(ProductID),
    FOREIGN KEY (WarehouseID) REFERENCES Warehouses(WarehouseID),
    FOREIGN KEY (TypeID) REFERENCES TransactionTypes(TypeID),
    FOREIGN KEY (CreatedByUserID) REFERENCES Users(UserID)
);

GO
CREATE TRIGGER trg_Return_Inventory
ON Returns
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE inv
    SET
        inv.Quantity = inv.Quantity + i.Quantity,
        inv.LastUpdated = GETDATE()
    FROM Inventory inv
    JOIN OrderItems oi ON oi.ProductID = inv.ProductID
    JOIN inserted i ON i.OrderItemID = oi.OrderItemID;

    INSERT INTO InventoryTransactions
        (ProductID, WarehouseID, Quantity, TypeID, ReferenceID, CreatedByUserID)
    SELECT
        oi.ProductID,
        inv.WarehouseID,
        i.Quantity,
        (SELECT TypeID FROM TransactionTypes WHERE TypeName = 'Return'),
        i.ReturnID,
        NULL
    FROM inserted i
    JOIN OrderItems oi ON oi.OrderItemID = i.OrderItemID
    JOIN Inventory inv ON inv.ProductID = oi.ProductID;
END;
GO

CREATE VIEW vw_OrderTotals AS
SELECT
    o.OrderID,
    o.CustomerID,
    o.StaffID,
    o.OrderDate,
    os.StatusName AS OrderStatus,
    SUM(oi.Quantity * oi.UnitPrice) AS SubtotalAmount,
    o.DiscountAmount,
    o.TaxRate,
    ROUND(
        (SUM(oi.Quantity * oi.UnitPrice) - ISNULL(o.DiscountAmount, 0))
        * (1 + ISNULL(o.TaxRate, 0)), 2) AS TotalAmount
FROM Orders o
JOIN OrderItems oi ON oi.OrderID = o.OrderID
JOIN OrderStatuses os ON os.StatusID = o.OrderStatusID
GROUP BY o.OrderID, o.CustomerID, o.StaffID, o.OrderDate,
         os.StatusName, o.DiscountAmount, o.TaxRate;

CREATE VIEW vw_Returns AS
SELECT
    r.ReturnID,
    r.OrderItemID,
    r.ReturnDate,
    r.Quantity,
    r.Reason,
    ROUND(r.Quantity * oi.UnitPrice, 2) AS RefundAmount
FROM Returns r
JOIN OrderItems oi ON oi.OrderItemID = r.OrderItemID;

CREATE INDEX IX_Orders_CustomerID ON Orders(CustomerID);
CREATE INDEX IX_Orders_Status ON Orders(OrderStatusID);
CREATE INDEX IX_Orders_OrderDate ON Orders(OrderDate);
CREATE INDEX IX_OrderItems_OrderID ON OrderItems(OrderID);
CREATE INDEX IX_OrderItems_ProductID ON OrderItems(ProductID);
CREATE INDEX IX_Inventory_ProductID ON Inventory(ProductID);
CREATE INDEX IX_Products_CategoryID ON Products(CategoryID);
CREATE INDEX IX_Payments_OrderID ON Payments(OrderID);