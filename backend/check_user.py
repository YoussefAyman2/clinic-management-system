import sqlite3
conn = sqlite3.connect('clinic.db')
cursor = conn.cursor()
cursor.execute('SELECT id, role FROM "User" WHERE id = ?', ('cmx2im76p0000fmknpew1dn9v',))
print(cursor.fetchone())
