import mongoose from "mongoose";

// Connect to the MongoDB database.
const connectDB = async () => {
    const mongoUri = process.env.MONGODB_URI?.trim();

    if (!mongoUri) {
        throw new Error('MONGODB_URI is not configured in server/.env');
    }

    mongoose.connection.on('connected', () => console.log('Database connected successfully'));
    mongoose.connection.on('disconnected', () => console.warn('Database disconnected'));
    mongoose.connection.on('error', (error) => console.error('Database connection error:', error.message));

    const protocolIndex = mongoUri.indexOf('://');
    const pathStart = mongoUri.indexOf('/', protocolIndex + 3);
    const connectionUri = pathStart === -1
        ? `${mongoUri}/lms`
        : mongoUri;

    await mongoose.connect(connectionUri, { serverSelectionTimeoutMS: 10000 });
};

export default connectDB;