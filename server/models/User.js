const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    googleId: {
      type: String,
      default: '',
      trim: true
    },
    name: {
      type: String,
      default: '',
      trim: true,
      maxlength: 160
    },
    picture: {
      type: String,
      default: '',
      trim: true
    },
    lastLoginAt: {
      type: Date,
      default: Date.now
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

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
