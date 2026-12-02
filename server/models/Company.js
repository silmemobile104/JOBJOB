const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    ownerEmail: {
      type: String,
      required: [true, 'กรุณาระบุอีเมลเจ้าของข้อมูล'],
      lowercase: true,
      trim: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'กรุณาระบุชื่อบริษัท'],
      trim: true,
      maxlength: 140
    },
    color: {
      type: String,
      default: '#4F46E5',
      trim: true,
      maxlength: 20
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      }
    }
  }
);

companySchema.index({ ownerEmail: 1, name: 1 });

module.exports = mongoose.models.Company || mongoose.model('Company', companySchema);
