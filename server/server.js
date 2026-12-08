import express from 'express'
import cors from 'cors'
import 'dotenv/config'
import mongoose from 'mongoose'
import connectDB from './configs/mongodb.js'
import { clerkWebhook, stripeWebhooks } from './controllers/webhooks.js'
import educatorRouter from './routes/educatorRoutes.js'
import userRouter from './routes/userRoutes.js'
import { clerkMiddleware } from '@clerk/express'
import connectCloudinary from './configs/cloudinary.js'
import courseRouter from './routes/courseRoute.js'

// Initialize express
const app = express()

// Connect to database without preventing the API from starting.
try {
    await connectDB()
} catch (error) {
    console.error(`Database startup failed: ${error.message}`)
}
await connectCloudinary()

// Middleware
app.use(cors())
app.use(clerkMiddleware())

// Routes
app.use('/api', (req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({
            success: false,
            message: 'Database is unavailable. Configure a valid MONGODB_URI and redeploy the server.'
        })
    }
    next()
})

app.get('/', (req, res) => res.send("API Working"))
app.get('/health', (req, res) => {
    const databaseStates = ['disconnected', 'connected', 'connecting', 'disconnecting']
    const database = databaseStates[mongoose.connection.readyState] || 'unknown'

    res.status(database === 'connected' ? 200 : 503).json({
        success: database === 'connected',
        database
    })
})
app.post('/clerk', express.raw({ type: 'application/json' }), clerkWebhook)
app.use('/api/user', express.json(), userRouter)
app.use('/api/educator', express.json(), educatorRouter)
app.use('/api/course', express.json(), courseRouter)
app.post('/stripe', express.raw({ type: 'application/json' }), stripeWebhooks)

//Port
	const PORT = process.env.PORT || 5000

	app.listen(PORT, () => {
		console.log(`Server is running on port ${PORT}`)
	})
