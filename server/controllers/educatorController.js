import { clerkClient, getAuth } from '@clerk/express';
import Course from '../models/Course.js';
import { v2 as cloudinary } from 'cloudinary';
import { Purchase } from '../models/Purchase.js';
import User from '../models/User.js';

//Update role to educator
export const updateRoleToEducator = async (req, res) => {
    try {
        const { userId } = getAuth(req)

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'You must be signed in to become an educator.'
            })
        }

        await clerkClient.users.updateUserMetadata(userId, {
            publicMetadata: {
                role: "educator"
            }
        })

        res.json({success: true, message: "You can publish your courses now!"})

    } catch (error) {
        res.status(500).json({success: false, message: error.message})
    }
}

//Add New Course
export const addNewCourse = async (req, res) => {
    try {
        const { courseData } = req.body;
        const imageFile = req.file
        const { courseThumbnailUrl } = req.body
        const educatorId = getAuth(req).userId

        if (!imageFile && !courseThumbnailUrl) {
            return res.status(400).json({
                success: false,
                message: 'Please upload a course thumbnail.'
            })
        }

        let parsedCourseData
        try {
            parsedCourseData = JSON.parse(courseData)
        } catch {
            return res.status(400).json({
                success: false,
                message: 'Course data is invalid.'
            })
        }

        parsedCourseData.educator = educatorId
        if (!imageFile) {
            if (typeof courseThumbnailUrl !== 'string' ||
                !/^\/(?:assets|src\/assets)\/[^/\\]+$/.test(courseThumbnailUrl)) {
                return res.status(400).json({
                    success: false,
                    message: 'Course thumbnail path is invalid.'
                })
            }

            parsedCourseData.courseThumbnail = courseThumbnailUrl
        }

        let imageUpload
        if (imageFile) {
            try {
                imageUpload = await cloudinary.uploader.upload(imageFile.path)
            } catch (error) {
                const cloudinaryError = error?.error || error
                const uploadErrorMessage = cloudinaryError?.message || error?.message || 'Unknown Cloudinary error.'
                const uploadErrorCode = cloudinaryError?.http_code || error?.http_code
                console.error('Cloudinary course thumbnail upload failed:', {
                    name: cloudinaryError?.name || error?.name,
                    httpCode: uploadErrorCode,
                    requestId: cloudinaryError?.request_id || error?.request_id,
                    message: uploadErrorMessage
                })
                const message = uploadErrorCode === 403
                    ? 'Cloudinary denied the thumbnail upload (403). Verify the account upload permissions and that the cloud name, API key, and API secret belong to the same Cloudinary account, or retry using the existing project thumbnail.'
                    : `Thumbnail upload failed: ${uploadErrorMessage}`
                return res.status(502).json({
                    success: false,
                    ...(uploadErrorCode === 403 && { code: 'CLOUDINARY_UPLOAD_FORBIDDEN' }),
                    message
                })
            }

            parsedCourseData.courseThumbnail = imageUpload.secure_url
        }

        const newCourse = await Course.create(parsedCourseData)

        res.status(201).json({ success: true, course: newCourse })

    } catch (error) {
        console.error('Failed to add course:', error.message)
        if (error.name === 'ValidationError') {
            return res.status(400).json({ success: false, message: error.message })
        }
        res.status(500).json({ success: false, message: error.message })
    }
}

//Get Educator Courses
export const getEducatorCourses = async(req, res)=>{
    try {
        const educator = getAuth(req).userId
        const courses = await Course.find({educator})
            .select('courseTitle courseThumbnail coursePrice discount enrolledStudents createdAt')
        const coursesWithEnrollmentCounts = courses.map(course => ({
            ...course.toObject(),
            enrolledStudents: course.enrolledStudents || []
        }))
        res.json({success: true, courses: coursesWithEnrollmentCounts})
    } catch (error) {
        console.error('Failed to load educator courses:', error.message)
        res.status(500).json({success: false, message: error.message})
    }
}

//Get Educator Dashboard Data(Total Earning, Enrolled Students, No. of Courses)

export const educatorDashboardData = async (req, res)=>{
    try {
        const educator = getAuth(req).userId;
        const courses = await Course.find({educator});
        const courseIds = courses.map(course => course._id);
        const totalCourses = courses.length;

        //Calculate total earnings from purchases
        const purchases = await Purchase.find({
            courseId: {$in: courseIds},
            status: 'completed'
        });
        
        const totalEarnings = purchases.reduce((sum, purchase)=> sum + purchase.amount, 0);

        const studentIds = [...new Set(courses.flatMap(course => course.enrolledStudents))];
        const students = await User.find({
            _id: { $in: studentIds }
        }, 'name imageUrl');
        const studentsById = new Map(students.map(student => [student._id, student]));
        const enrolledStudentsData = courses.flatMap(course =>
            course.enrolledStudents.flatMap(studentId => {
                const student = studentsById.get(studentId);
                return student ? [{ courseTitle: course.courseTitle, student }] : [];
            })
        );

        res.json({
            success: true,
            dashboardData: {
                totalEarnings, enrolledStudentsData, totalCourses
            }
        });
    } catch (error) {
        console.error('Failed to load educator dashboard:', error.message);
        res.status(500).json({success: false, message: error.message});
    }
}

//Get enrolled students data with purchase data
export const getEnrolledStudentsData = async(req, res) => {
    try {
        const educator = getAuth(req).userId;
        const courses = await Course.find({educator});
        const courseIds = courses.map(course => course._id);

        const purchases = await Purchase.find({
            courseId: {$in: courseIds},
            status: 'completed'
        })
            .populate('userId', 'name imageUrl')
            .populate('courseId', 'courseTitle')

        const enrolledStudents = purchases.flatMap(purchase =>
            purchase.userId && purchase.courseId
                ? [{
                    student: purchase.userId,
                    courseTitle: purchase.courseId.courseTitle,
                    purchaseDate: purchase.createdAt
                }]
                : []
        );
        res.json({success: true, enrolledStudents})
    } catch (error) {
        console.error('Failed to load enrolled students:', error.message)
        res.status(500).json({success: false, message: error.message});
    }
}
