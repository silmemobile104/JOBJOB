const mongoose = require('mongoose');
const { TASK_STATUSES, TASK_PRIORITIES } = require('../config/env');

const taskSchema = new mongoose.Schema(
  {
    ownerEmail: {
      type: String,
      required: [true, 'กรุณาระบุอีเมลเจ้าของงาน'],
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
      required: [true, 'กรุณาระบุชื่องาน'],
      trim: true,
      maxlength: 240
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'in_progress'
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'medium'
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    dueDate: {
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
        ret.projectId = ret.projectId ? ret.projectId.toString() : null;
        delete ret._id;
        return ret;
      }
    }
  }
);

taskSchema.index({ ownerEmail: 1, projectId: 1 });

module.exports = mongoose.models.Task || mongoose.model('Task', taskSchema);
