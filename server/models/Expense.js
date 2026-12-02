const mongoose = require('mongoose');
const { EXPENSE_CATEGORIES } = require('../config/env');

const expenseSchema = new mongoose.Schema(
  {
    ownerEmail: {
      type: String,
      required: [true, 'กรุณาระบุอีเมลเจ้าของรายการ'],
      lowercase: true,
      trim: true,
      index: true
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'กรุณาระบุโปรเจกต์'],
      index: true
    },
    title: {
      type: String,
      required: [true, 'กรุณาระบุรายการค่าใช้จ่าย'],
      trim: true,
      maxlength: 200
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      default: 'อื่นๆ'
    },
    amount: {
      type: Number,
      required: [true, 'กรุณาระบุจำนวนเงิน'],
      min: [0.01, 'จำนวนเงินต้องมากกว่า 0']
    },
    date: {
      type: Date,
      default: Date.now
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    receiptUrl: {
      type: String,
      default: '',
      trim: true
    }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        ret.projectId = ret.projectId ? ret.projectId.toString() : null;
        delete ret._id;
        return ret;
      }
    }
  }
);

expenseSchema.index({ ownerEmail: 1, projectId: 1, date: -1 });

module.exports = mongoose.models.Expense || mongoose.model('Expense', expenseSchema);
