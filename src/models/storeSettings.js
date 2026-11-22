import mongoose from "mongoose";

const PriceTypeSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    trim: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  active: {
    type: Boolean,
    default: true
  }
}, { _id: false });

const StoreSettingsSchema = new mongoose.Schema({
  storeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Store',
    required: true,
    unique: true
  },
  slug: {
    type: String,
    required: true,
    index: true
  },
  
  // POS Settings
  allowCreditSales: {
    type: Boolean,
    default: true
  },
  allowPriceAdjustment: {
    type: Boolean,
    default: false
  },
  allowPriceTypeSelection: {
    type: Boolean,
    default: false
  },
  allowDecimalQuantity: {
    type: Boolean,
    default: false
  },
  enableBusinessDate: {
    type: Boolean,
    default: false
  },
  deliveryEnabled: {
    type: Boolean,
    default: false
  },
  serviceChargeEnabled: {
    type: Boolean,
    default: false
  },
  discountEnabled: {
    type: Boolean,
    default: false
  },
  otherPaymentMethods: {
    type: [String],
    default: []
  },
  bankNames: {
    type: [String],
    default: []
  },
  referrerBonusPercentage: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  printInvoiceEnabled: {
    type: Boolean,
    default: false
  },

  // Configurable store-specific price types (unlimited)
  priceTypes: {
    type: [PriceTypeSchema],
    default: []
  },
  // Single default price type id
  defaultPriceTypeId: {
    type: String,
    default: null
  },
  
  // Store Information
  storeName: String,
  storeAddress: String,
  storePhone: String,
  storeEmail: String,
  taxId: String,
  currency: {
    type: String,
    default: 'NGN'
  },
  
  // Notification Settings
  emailNotifications: {
    type: Boolean,
    default: true
  },
  smsNotifications: {
    type: Boolean,
    default: false
  },
  orderAlerts: {
    type: Boolean,
    default: true
  },
  lowStockAlerts: {
    type: Boolean,
    default: true
  },
  paymentAlerts: {
    type: Boolean,
    default: true
  },
  allowComplimentarySale: {
    type: Boolean,
    default: false
  },
  
  // Security Settings
  twoFactorEnabled: {
    type: Boolean,
    default: false
  },
  sessionTimeout: {
    type: Number,
    default: 30
  },
  
  // Appearance Settings
  theme: {
    type: String,
    default: 'light',
    enum: ['light', 'dark', 'auto']
  },
  language: {
    type: String,
    default: 'en'
  },
  dateFormat: {
    type: String,
    default: 'DD/MM/YYYY'
  },
  timeFormat: {
    type: String,
    default: '12h',
    enum: ['12h', '24h']
  },
  
  // Printing Settings
  receiptFormat: {
    type: String,
    default: 'standard',
    enum: ['standard', 'compact', 'detailed']
  },
  autoPrint: {
    type: Boolean,
    default: false
  },
  printerName: String,
  receiptFontFamily: {
    type: String,
    default: 'monospace'
  },
  receiptFontSize: {
    type: Number,
    default: 12
  },
  receiptFooterNote: {
    type: String,
    default: ''
  },
  receiptSpecialNote: {
    type: String,
    default: ''
  },
  showWalletBalanceOnReceipt: {
    type: Boolean,
    default: false
  },
  showOutstandingBalanceOnReceipt: {
    type: Boolean,
    default: false
  },
  
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt timestamp before saving
StoreSettingsSchema.pre('save', function(next) {
  // Keep defaultPriceTypeId consistent with configured priceTypes.
  if (this.defaultPriceTypeId) {
    const hasDefault = (this.priceTypes || []).some((pt) => pt.id === this.defaultPriceTypeId);
    if (!hasDefault) {
      this.defaultPriceTypeId = null;
    }
  }

  this.updatedAt = Date.now();
  next();
});

StoreSettingsSchema.path('priceTypes').validate(function (value) {
  const ids = (value || []).map((pt) => pt?.id).filter(Boolean);
  return ids.length === new Set(ids).size;
}, 'priceTypes ids must be unique.');

const cachedStoreSettingsModel = mongoose.models.StoreSettings;
if (cachedStoreSettingsModel && !cachedStoreSettingsModel.schema.path('serviceChargeEnabled')) {
  delete mongoose.models.StoreSettings;
}

export default mongoose.models.StoreSettings || mongoose.model('StoreSettings', StoreSettingsSchema);
