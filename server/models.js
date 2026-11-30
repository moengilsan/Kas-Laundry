import mongoose from 'mongoose';

const { Schema } = mongoose;
const options = { timestamps: true };

const userSchema = new Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    pin: String, // bcrypt hash of the 4-6 digit shared-phone PIN
    role: { type: String, enum: ['admin', 'worker', 'daily'], required: true },
}, options);

const serviceSchema = new Schema({
    name: { type: String, required: true, unique: true },
    price: { type: Number, min: 0, required: true },
    unit: { type: String, enum: ['kg', 'piece'], default: 'kg' },
}, options);

const customerSchema = new Schema({
    name: { type: String, required: true },
    phone: { type: String, required: true, unique: true },
    address: String,
    notes: String,
}, options);

const orderSchema = new Schema({
    code: { type: String, unique: true, required: true },
    customerName: { type: String, required: true },
    customerRef: String, // _id of the customer record
    customerPhone: { type: String, required: true },
    customerId: String, // older records only
    customerAddress: String,
    service: String,
    unit: String,
    quantity: Number,
    rate: Number,
    total: Number,
    status: { type: String, default: 'Received' },
    paid: { type: Number, default: 0 },
    payment: { type: String, enum: ['Pending', 'Partial', 'Paid'], default: 'Pending' },
    method: String,
    payments: [{ _id: false, amount: Number, method: String, by: String, at: String }],
    assigned: { type: String, default: '' },
    notes: String,
}, options);

const attendanceSchema = new Schema({
    worker: String,
    date: String,
    hours: Number,
    wage: Number,
}, options);
attendanceSchema.index({ worker: 1, date: 1 }, { unique: true });

const expenseSchema = new Schema({
    description: String,
    amount: Number,
    by: String,
}, options);

const supplySchema = new Schema({
    name: String,
    quantity: Number,
    unit: String,
}, options);

export const User = mongoose.model('User', userSchema);
export const Service = mongoose.model('Service', serviceSchema);
export const Customer = mongoose.model('Customer', customerSchema);
export const Order = mongoose.model('Order', orderSchema);
export const Attendance = mongoose.model('Attendance', attendanceSchema);
export const Expense = mongoose.model('Expense', expenseSchema);
export const Supply = mongoose.model('Supply', supplySchema);
