import * as mongoose from 'mongoose';
import * as bcrypt from 'bcrypt';
import { UserSchema } from '../authentication/user.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
require('dotenv').config();

const User = mongoose.model('user', UserSchema);

async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.DB);
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
  }
}

const users = [
  {
    overview: {
      firstName: 'admin',
      lastName: 'admin',
      email: 'admin@hauper.com',
      password: 'Admin@123',
      contact: '9408860729',
      department: 'marketing',
      status: 'active',
    },
    permissions: [
      {
        moduleName: 'Region',
        moduleUrl: '/region',
        moduleActivities: [
          {
            activityName: 'Create Region',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Region',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Region',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Region',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Unit',
        moduleUrl: '/unit',
        moduleActivities: [
          {
            activityName: 'Create Unit',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Unit',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Unit',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Unit',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Users',
        moduleUrl: '/users',
        moduleActivities: [
          {
            activityName: 'Create Users',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Users',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Users',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Users',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Adduser',
        moduleUrl: '/adduser',
        moduleActivities: [
          {
            activityName: 'Create Adduser',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Adduser',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Adduser',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Users',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Edituser',
        moduleUrl: '/edituser',
        moduleActivities: [
          {
            activityName: 'Create Edituser',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Edituser',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Edituser',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Edituser',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Product',
        moduleUrl: '/product',
        moduleActivities: [
          {
            activityName: 'Create Product',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Product',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Product',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Product',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Category',
        moduleUrl: '/category',
        moduleActivities: [
          {
            activityName: 'Create Category',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Category',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Category',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Category',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'SubCategory',
        moduleUrl: '/subcategory',
        moduleActivities: [
          {
            activityName: 'Create SubCategory',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit SubCategory',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View SubCategory',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete SubCategory',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Accessory',
        moduleUrl: '/accessory',
        moduleActivities: [
          {
            activityName: 'Create Accessory',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Accessory',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Accessory',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Accessory',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Languages',
        moduleUrl: '/languages',
        moduleActivities: [
          {
            activityName: 'Create Languages',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Languages',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Languages',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Languages',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Translations',
        moduleUrl: '/translations',
        moduleActivities: [
          {
            activityName: 'Create Translations',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Translations',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Translations',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Translations',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Attribute',
        moduleUrl: '/attribute',
        moduleActivities: [
          {
            activityName: 'Create Attribute',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Attribute',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Attribute',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Attribute',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Retailer',
        moduleUrl: '/retailer',
        moduleActivities: [
          {
            activityName: 'Create Retailer',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Retailer',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Retailer',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Retailer',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Auth',
        moduleUrl: '/auth',
        moduleActivities: [
          {
            activityName: 'Create Auth',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Auth',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Auth',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Auth',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Dashboard',
        moduleUrl: '/dashboard',
        moduleActivities: [
          {
            activityName: 'Create Dashboard',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Dashboard',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Dashboard',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Dashboard',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Demo',
        moduleUrl: '/demo',
        moduleActivities: [
          {
            activityName: 'Create Demo',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Demo',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Demo',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Demo',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Quiz',
        moduleUrl: '/quiz',
        moduleActivities: [
          {
            activityName: 'Create Quiz',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Quiz',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Quiz',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Quiz',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Leads',
        moduleUrl: '/lead',
        moduleActivities: [
          {
            activityName: 'View Leads',
            activityFunction: 'view',
            isSelected: false,
          },
          {
            activityName: 'Delete Leads',
            activityFunction: 'delete',
            isSelected: false,
          },
        ],
      },
      {
        moduleName: 'Scrappings',
        moduleUrl: '/scrapping',
        moduleActivities: [
          {
            activityName: 'Edit Scrapping',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Scrapping',
            activityFunction: 'view',
            isSelected: true,
          },
        ],
      },
      {
        moduleName: 'Mappings',
        moduleUrl: '/mapping',
        moduleActivities: [
          {
            activityName: 'Create Mapping',
            activityFunction: 'add',
            isSelected: true,
          },
          {
            activityName: 'Edit Mapping',
            activityFunction: 'edit',
            isSelected: true,
          },
          {
            activityName: 'View Mapping',
            activityFunction: 'view',
            isSelected: true,
          },
          {
            activityName: 'Delete Mapping',
            activityFunction: 'delete',
            isSelected: true,
          },
        ],
      },
    ],
    isAdmin: true,
    is2FA: false,
  },
];

async function seedData() {
  try {
    const count = await User.countDocuments();
    if (count === 0) {
      for (const userData of users) {
        const hashedPassword = await bcrypt.hash(
          userData.overview.password,
          10,
        );
        userData.overview.password = hashedPassword;
        const seedUser = new User(userData);
        await seedUser.save();
        console.log(`User "${userData.overview.email}" seeded successfully`);
      }
    } else {
      console.log('Data already exists in the database. Skipping seeding.');
    }
  } catch (error) {
    console.error('Failed to seed data:', error);
  }
}
async function runSeeder() {
  await connectToDatabase();
  await seedData();
  mongoose.disconnect();
}

runSeeder();
