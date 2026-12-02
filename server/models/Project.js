const mongoose = require('mongoose');
const { PROJECT_STATUSES } = require('../config/env');

const projectSchema = new mongoose.Schema(
  {
    ownerEmail: {
      type: String,
      required: [true, 'กรุณาระบุอีเมลเจ้าของโปรเจกต์'],
      lowercase: true,
      trim: true,
      index: true
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
      index: true
    },
    name: {
      type: String,
      required: [true, 'กรุณาระบุชื่อโปรเจกต์'],
      trim: true,
      maxlength: 160
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000
    },
    category: {
      type: String,
      default: 'ทั่วไป',
      trim: true,
      maxlength: 80
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'active'
    },
    budget: {
      type: Number,
      required: [true, 'กรุณาระบุงบประมาณ'],
      min: [0, 'งบประมาณต้องไม่ติดลบ']
    },
    deadline: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        ret.companyId = ret.companyId ? ret.companyId.toString() : null;
        delete ret._id;
        return ret;
      }
    }
  }
);

projectSchema.index({ ownerEmail: 1, updatedAt: -1 });
projectSchema.index({ ownerEmail: 1, companyId: 1, updatedAt: -1 });

module.exports = mongoose.models.Project || mongoose.model('Project', projectSchema);
