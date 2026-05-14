const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// ── Connect to SMS database ──
const sms = mysql.createConnection({
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: '',
    database: 'sms_db'
});

// ── Connect to Inventory database ──
const inv = mysql.createConnection({
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: '',
    database: 'inventory'
});

sms.connect(err => {
    if (err) console.log('SMS DB Error:', err);
    else console.log('Connected to sms_db');
});

inv.connect(err => {
    if (err) console.log('Inventory DB Error:', err);
    else console.log('Connected to inventory');
});

// ==================
// PRODUCTS / ITEMS
// ==================
app.get('/api/products', (req, res) => {
    inv.query('SELECT * FROM products', (err, inv_result) => {
        if (err) return res.json({ error: err.message });
        sms.query('SELECT * FROM item_list', (err2, sms_result) => {
            if (err2) return res.json({ error: err2.message });
            res.json({
                inventory_products: inv_result,
                sms_items: sms_result
            });
        });
    });
});

app.post('/api/products', (req, res) => {
    const { productcode, productname, costprice, sellprice, brand } = req.body;

    // Save to inventory.products
    inv.query(
        'INSERT INTO products (productcode, productname, costprice, sellprice, brand) VALUES (?,?,?,?,?)',
        [productcode, productname, costprice, sellprice, brand],
        (err) => {
            if (err) return res.json({ error: err.message });

            // Get first supplier_id from sms_db
            sms.query('SELECT id FROM supplier_list LIMIT 1', (err2, rows) => {
                const supplier_id = rows && rows.length > 0 ? rows[0].id : 1;

                // Save to sms_db.item_list
                sms.query(
                    'INSERT INTO item_list (name, description, supplier_id, cost, status) VALUES (?,?,?,?,1)',
                    [productname, brand, supplier_id, costprice],
                    (err3) => {
                        if (err3) return res.json({ error: err3.message });
                        res.json({ success: true, message: 'Product synced to both systems' });
                    }
                );
            });
        }
    );
});

// ==================
// SUPPLIERS
// ==================
app.get('/api/suppliers', (req, res) => {
    inv.query('SELECT * FROM suppliers', (err, inv_result) => {
        if (err) return res.json({ error: err.message });
        sms.query('SELECT * FROM supplier_list', (err2, sms_result) => {
            if (err2) return res.json({ error: err2.message });
            res.json({
                inventory_suppliers: inv_result,
                sms_suppliers: sms_result
            });
        });
    });
});

app.post('/api/suppliers', (req, res) => {
    const { suppliercode, fullname, location, mobile } = req.body;

    // Save to inventory.suppliers
    inv.query(
        'INSERT INTO suppliers (suppliercode, fullname, location, mobile) VALUES (?,?,?,?)',
        [suppliercode, fullname, location, mobile],
        (err) => {
            if (err) return res.json({ error: err.message });

            // Save to sms_db.supplier_list
            sms.query(
                'INSERT INTO supplier_list (name, address, cperson, contact, status) VALUES (?,?,?,?,1)',
                [fullname, location, fullname, mobile],
                (err2) => {
                    if (err2) return res.json({ error: err2.message });
                    res.json({ success: true, message: 'Supplier synced to both systems' });
                }
            );
        }
    );
});

// ==================
// SALES
// ==================
app.get('/api/sales', (req, res) => {
    inv.query('SELECT * FROM salesinfo', (err, inv_result) => {
        if (err) return res.json({ error: err.message });
        sms.query('SELECT * FROM sales_list', (err2, sms_result) => {
            if (err2) return res.json({ error: err2.message });
            res.json({
                inventory_sales: inv_result,
                sms_sales: sms_result
            });
        });
    });
});

app.post('/api/sales', (req, res) => {
    const { date, productcode, customercode, quantity, revenue, soldby } = req.body;

    // Save to inventory.salesinfo
    inv.query(
        'INSERT INTO salesinfo (date, productcode, customercode, quantity, revenue, soldby) VALUES (?,?,?,?,?,?)',
        [date, productcode, customercode, quantity, revenue, soldby],
        (err) => {
            if (err) return res.json({ error: err.message });

            // Save to sms_db.sales_list
            const sales_code = 'SALE-' + Math.floor(Math.random() * 9000 + 1000);
            sms.query(
                'INSERT INTO sales_list (sales_code, client, amount, remarks, stock_ids) VALUES (?,?,?,?,?)',
                [sales_code, customercode, revenue, 'Synced from Inventory', productcode],
                (err2) => {
                    if (err2) return res.json({ error: err2.message });
                    res.json({ success: true, message: 'Sale synced to both systems' });
                }
            );
        }
    );
});

// ==================
// PURCHASES
// ==================
app.get('/api/purchases', (req, res) => {
    inv.query('SELECT * FROM purchaseinfo', (err, inv_result) => {
        if (err) return res.json({ error: err.message });
        sms.query('SELECT * FROM purchase_order_list', (err2, sms_result) => {
            if (err2) return res.json({ error: err2.message });
            res.json({
                inventory_purchases: inv_result,
                sms_purchases: sms_result
            });
        });
    });
});

app.post('/api/purchases', (req, res) => {
    const { suppliercode, productcode, date, quantity, totalcost } = req.body;

    // Save to inventory.purchaseinfo
    inv.query(
        'INSERT INTO purchaseinfo (suppliercode, productcode, date, quantity, totalcost) VALUES (?,?,?,?,?)',
        [suppliercode, productcode, date, quantity, totalcost],
        (err) => {
            if (err) return res.json({ error: err.message });

            // Get supplier_id from sms_db by matching name
            inv.query('SELECT fullname FROM suppliers WHERE suppliercode=? LIMIT 1', [suppliercode], (err2, rows) => {
                const suppname = rows && rows.length > 0 ? rows[0].fullname : '';
                sms.query('SELECT id FROM supplier_list WHERE name=? LIMIT 1', [suppname], (err3, srows) => {
                    const supplier_id = srows && srows.length > 0 ? srows[0].id : 1;
                    const po_code = 'PO-' + Math.floor(Math.random() * 9000 + 1000);

                    // Save to sms_db.purchase_order_list
                    sms.query(
                        'INSERT INTO purchase_order_list (po_code, supplier_id) VALUES (?,?)',
                        [po_code, supplier_id],
                        (err4) => {
                            if (err4) return res.json({ error: err4.message });
                            res.json({ success: true, message: 'Purchase synced to both systems' });
                        }
                    );
                });
            });
        }
    );
});

// ==================
// STOCK
// ==================
app.get('/api/stock', (req, res) => {
    inv.query('SELECT * FROM currentstock', (err, inv_result) => {
        if (err) return res.json({ error: err.message });
        sms.query('SELECT * FROM stock_list', (err2, sms_result) => {
            if (err2) return res.json({ error: err2.message });
            res.json({
                inventory_stock: inv_result,
                sms_stock: sms_result
            });
        });
    });
});

// ==================
// CUSTOMERS
// ==================
app.get('/api/customers', (req, res) => {
    inv.query('SELECT * FROM customers', (err, result) => {
        if (err) return res.json({ error: err.message });
        res.json({ inventory_customers: result });
    });
});

app.post('/api/customers', (req, res) => {
    const { customercode, fullname, location, phone } = req.body;
    inv.query(
        'INSERT INTO customers (customercode, fullname, location, phone) VALUES (?,?,?,?)',
        [customercode, fullname, location, phone],
        (err) => {
            if (err) return res.json({ error: err.message });
            res.json({ success: true, message: 'Customer added to inventory' });
        }
    );
});

// ==================
// USERS
// ==================
app.get('/api/users', (req, res) => {
    inv.query('SELECT id, name, username, usertype FROM users', (err, inv_result) => {
        if (err) return res.json({ error: err.message });
        sms.query('SELECT id, firstname, lastname, username, type FROM users', (err2, sms_result) => {
            if (err2) return res.json({ error: err2.message });
            res.json({
                inventory_users: inv_result,
                sms_users: sms_result
            });
        });
    });
});

// ==================
// USERLOGS
// ==================
app.get('/api/userlogs', (req, res) => {
    inv.query('SELECT * FROM userlogs', (err, result) => {
        if (err) return res.json({ error: err.message });
        res.json({ inventory_userlogs: result });
    });
});

// ==================
// BACK ORDERS (sms only)
// ==================
app.get('/api/backorders', (req, res) => {
    sms.query('SELECT * FROM back_order_list', (err, result) => {
        if (err) return res.json({ error: err.message });
        res.json({ sms_backorders: result });
    });
});

// ==================
// RECEIVING LIST (sms only)
// ==================
app.get('/api/receiving', (req, res) => {
    sms.query('SELECT * FROM receiving_list', (err, result) => {
        if (err) return res.json({ error: err.message });
        res.json({ sms_receiving: result });
    });
});

// ==================
// RETURN LIST (sms only)
// ==================
app.get('/api/returns', (req, res) => {
    sms.query('SELECT * FROM return_list', (err, result) => {
        if (err) return res.json({ error: err.message });
        res.json({ sms_returns: result });
    });
});

// ==================
// START SERVER
// ==================
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Main API running at http://localhost:${PORT}`);
    console.log('Available endpoints:');
    console.log('  GET  /api/products');
    console.log('  POST /api/products');
    console.log('  GET  /api/suppliers');
    console.log('  POST /api/suppliers');
    console.log('  GET  /api/sales');
    console.log('  POST /api/sales');
    console.log('  GET  /api/purchases');
    console.log('  POST /api/purchases');
    console.log('  GET  /api/stock');
    console.log('  GET  /api/customers');
    console.log('  POST /api/customers');
    console.log('  GET  /api/users');
    console.log('  GET  /api/userlogs');
    console.log('  GET  /api/backorders');
    console.log('  GET  /api/receiving');
    console.log('  GET  /api/returns');
});