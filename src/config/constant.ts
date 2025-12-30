export let constants: any;
export let AUTHENTICATION: any;
export let LANGUAGE: any;
export let GENERAL: any;
export let TRANSLATION: any;
export let PERMISSION: any;
export let REGION: any;
export let UNIT: any;
export let ATTRIBUTE: any;
export let SUBCATEGORY: any;
export let CATEGORY: any;
export let ACCESSORY: any;
export let PRODUCT: any;
export let MAPPING: any;
export let ROLE: any;
export let QUIZ: any;
export let RETAILER: any;
export let PAGE: any;
export let LEAD: any;
export let COMPATIBILITY_MAPPING: any;
export let HELP: any;
export let PRODUCTCRONJOB: any;
export let MASTER: any;
export let ICECAT: any;

// eslint-disable-next-line prefer-const
constants = {
  WEB_STATUS_CODE: {
    OK: 200,
    SERVER_ERROR: 500,
    BAD_REQUEST: 400,
  },
};

// eslint-disable-next-line prefer-const
GENERAL = {
  GENERAL: 'Something went wrong.',
};

// eslint-disable-next-line prefer-const
AUTHENTICATION = {
  LOGIN_SUCCESS: 'Login sucessfully',
  USER_GET_SUCCESS: 'Get user sucessfully',
  USER_NOT_FOUND: 'User not found.',
  PERMISSION_DEINED: 'Access denied',
  PEMISSION_ACCESS: 'Access sent sucessfully',
  MAIL_SENT_SUCESSFULLY: 'Mail sent sucessfully',
  PASSWORD_RESET: 'Password reset sucessfully',
  USER_ADD: 'User added sucessfully',
  GET_SINGLE_USER: 'User get sucessfully',
  GET_USER: 'Get users list sucessfully',
  UPDATE_USER: 'User updated sucessfully',
  DELETE_USER: 'User deleted sucessfully',
  STATUS_UPDATE: 'User status updated sucessfully',
};

// eslint-disable-next-line prefer-const
LANGUAGE = {
  CREATE: 'Language created sucessfully',
  GET: 'Get language list sucessfully',
  DELETE: 'Language deleted sucessfully',
  UPDATE: 'Language updated sucessfully',
  STATUS_UPDATE: 'Language status updated sucessfully',
};

// eslint-disable-next-line prefer-const
TRANSLATION = {
  CREATE: 'Translation created sucessfully',
  GET_SINGLE: 'Translation get sucessfully',
  GET: 'Get traslation list sucessfully',
  DELETE: 'Translation deleted sucessfully',
  UPDATE: 'Translation updated sucessfully',
};

// eslint-disable-next-line prefer-const
PERMISSION = {
  REQUEST_SENT: 'Request sent sucessfully.',
  GET_ALL_REQUEST: 'Request get sucessfully',
  REQUEST_ACCEPT: 'Request accepted sucessfully',
  REQUEST_REJECT: 'Request rejected sucessfully',
  STATIC_PERMISSION: 'Get permission data sucessfully',
};

// eslint-disable-next-line prefer-const
REGION = {
  CREATE: 'Region created sucessfully',
  GET_SINGLE: 'Region get sucessfully',
  GET: 'Get Region list sucessfully',
  DELETE: 'Region deleted sucessfully',
  UPDATE: 'Region updated sucessfully',
};

// eslint-disable-next-line prefer-const
UNIT = {
  CREATE: 'Unit created sucessfully',
  GET_SINGLE: 'Unit get sucessfully',
  GET: 'Get unit list sucessfully',
  DELETE: 'Unit deleted sucessfully',
  UPDATE: 'Unit updated sucessfully',
};

// eslint-disable-next-line prefer-const
ATTRIBUTE = {
  CREATE: 'Attribute created sucessfully',
  GET_SINGLE: 'Attribute get sucessfully',
  GET: 'Get attribute list sucessfully',
  DELETE: 'Attribute deleted sucessfully',
  UPDATE: 'Attribute updated sucessfully',
};

// eslint-disable-next-line prefer-const
SUBCATEGORY = {
  CREATE: 'Subcategory created sucessfully',
  GET_SINGLE: 'Subcategory get sucessfully',
  GET: 'Get subcategory list sucessfully',
  DELETE: 'Subcategory deleted sucessfully',
  UPDATE: 'Subcategory updated sucessfully',
  UPLOAD: 'Image upload sucessfully',
  DELETEIMAGE: 'Image deleted sucessfully',
};

// eslint-disable-next-line prefer-const
CATEGORY = {
  CREATE: 'Category created sucessfully',
  GET_SINGLE: 'Category get sucessfully',
  GET: 'Get category list sucessfully',
  DELETE: 'Category deleted sucessfully',
  UPDATE: 'Category updated sucessfully',
  UPLOAD: 'Image upload sucessfully',
  DELETEIMAGE: 'Image deleted sucessfully',
};

// eslint-disable-next-line prefer-const
ACCESSORY = {
  CREATE: 'Accessory created sucessfully',
  GET_SINGLE: 'Accessory get sucessfully',
  GET: 'Get Accessory list sucessfully',
  DELETE: 'Accessory deleted sucessfully',
  UPDATE: 'Accessory updated sucessfully',
  DELETEIMAGE: 'Image deleted sucessfully',
};


MASTER = {
  CREATE: 'Master created sucessfully',
  GET_SINGLE: 'Master get sucessfully',
  GET: 'Get Master list sucessfully',
  DELETE: 'Master deleted sucessfully',
  UPDATE: 'Master updated sucessfully',
 
};


// eslint-disable-next-line prefer-const
PRODUCT = {
  CREATE: 'Product created sucessfully',
  GET_SINGLE: 'Product get sucessfully',
  GET: 'Get product list sucessfully',
  DELETE: 'Product deleted sucessfully',
  UPDATE: 'Product updated sucessfully',
  PDF: 'PDF url created sucessfully',
  PAGE_GET: 'Page get sucessfully',
  PAGE_SEED: 'Page seed sucessfully',
  VERIFY: 'Verification data get sucessfully',
  DELETEIMAGE: 'Image deleted sucessfully',
  SCRAPERCHECK: 'Scraper check run sucessfully',
  SCRAPERSTATUSUPDATE: 'Status updated successfully',
  SCRAPDISABLE: 'Scrapping is disable for this brand',
};

// eslint-disable-next-line prefer-const
MAPPING = {
  CREATE: 'Mapping created sucessfully',
  GET: 'Product mapping get sucessfully',
};

// eslint-disable-next-line prefer-const
ROLE = {
  CREATE: 'Role created sucessfully',
  GET_SINGLE: 'Role get sucessfully',
  GET: 'Role list sucessfully',
  UPDATE: 'Role updated sucessfully',
  DELETE: 'Role deleted sucessfully',
};

// eslint-disable-next-line prefer-const
QUIZ = {
  CREATE: 'Quiz created sucessfully',
  GET_SINGLE: 'Quiz get sucessfully',
  GET: 'Quiz get sucessfully',
  UPDATE: 'Quiz updated sucessfully',
  DELETE: 'Quiz deleted sucessfully',
  UPLOAD: 'Quiz Image upload sucessfully',
  DELETEIMAGE: 'Image deleted sucessfully',
};

// eslint-disable-next-line prefer-const
RETAILER = {
  CREATE: 'Retailer created sucessfully',
  GET_SINGLE: 'Retailer get sucessfully',
  GET: 'Retailer list sucessfully',
  UPDATE: 'Retailer updated sucessfully',
  DELETE: 'Retailer deleted sucessfully',
  MAPPING: 'Retailer mapping sucessfully',
  RETAILER_DATA_UPDATE: 'Retailer data updated sucessfully',
  RETAILER_DATA_GET: 'Retailer data get sucessfully',
  RETAILER_DATA_DELETE: 'Retailer data deleted sucessfully',
  RETAILER_FILE_CHECK: 'File is valid format',
};

// eslint-disable-next-line prefer-const
PAGE = {
  CREATE: 'Page created sucessfully',
  GET_SINGLE: 'Page get sucessfully',
};

// eslint-disable-next-line prefer-const
LEAD = {
  CREATE: 'From submited sucessfully',
  GET_SINGLE: 'Lead get sucessfully',
  GET: 'Get leads list sucessfully',
  DELETE: 'Lead deleted sucessfully',
};

// eslint-disable-next-line prefer-const
HELP = {
  CREATE: 'Help created sucessfully',
  GET_SINGLE: 'Help get sucessfully',
  GET: 'Get Help list sucessfully',
  DELETE: 'Help deleted sucessfully',
  UPLOAD: 'Quiz Image upload sucessfully',
  DELETEIMAGE: 'Image deleted sucessfully',
};

// eslint-disable-next-line prefer-const
COMPATIBILITY_MAPPING = {
  CREATE: 'Compatibility created sucessfully',
  GET_SINGLE: 'Compatibility get sucessfully',
  GET: 'Get compatibility list sucessfully',
  DELETE: 'Compatibility deleted sucessfully',
  UPDATE: 'Compatibility updated sucessfully',
};


PRODUCTCRONJOB = {
  CREATE: 'CRONJOB created sucessfully',
  GET_SINGLE: 'CRONJOB get sucessfully',
  GET: 'Get CRON list sucessfully',
  DELETE: 'CRON deleted sucessfully',
  UPDATE: 'CRON updated sucessfully',
  EXECUTE:'CRON job started sucessfully.Results can be seen in product module'
};


ICECAT = {
  CREATE: 'CRONJOB created sucessfully',
  GET_SINGLE: 'CRONJOB get sucessfully',
  GET: 'Get CRON list sucessfully',
  DELETE: 'CRON deleted sucessfully',
  UPDATE: 'CRON updated sucessfully',
  EXECUTE:'CRON job started sucessfully.Results can be seen in product module'
};