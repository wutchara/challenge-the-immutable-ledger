with open("init.sql", "w") as f:
    f.write("""
CREATE TABLE account_info (
    account_id VARCHAR(50) PRIMARY KEY, 
    name VARCHAR(100), 
    address VARCHAR(200), 
    phone VARCHAR(50), 
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE account_events (
    id INT AUTO_INCREMENT PRIMARY KEY, 
    account_id VARCHAR(50), 
    version INT, 
    event_type ENUM('CREDIT','DEBIT'), 
    amount DECIMAL(10,2), 
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
    UNIQUE(account_id, version), 
    FOREIGN KEY (account_id) REFERENCES account_info(account_id)
);

CREATE TABLE account_balances (
    account_id VARCHAR(50) PRIMARY KEY, 
    current_balance DECIMAL(10,2), 
    last_version INT, 
    last_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, 
    FOREIGN KEY (account_id) REFERENCES account_info(account_id)
);

""")
    
    for i in range(1, 101):
        account_id = f"ACC-{i:03d}"
        name = f"User {i}"
        f.write(f"INSERT INTO account_info (account_id, name) VALUES ('{account_id}', '{name}');\n")
        f.write(f"INSERT INTO account_events (account_id, version, event_type, amount) VALUES ('{account_id}', 1, 'CREDIT', 10000.00);\n")
        f.write(f"INSERT INTO account_balances (account_id, current_balance, last_version) VALUES ('{account_id}', 10000.00, 1);\n")

print("init.sql generated.")
