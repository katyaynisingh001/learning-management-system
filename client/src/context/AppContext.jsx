/* eslint-disable react-refresh/only-export-components */
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { createContext , useCallback, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import humanizeDuration from 'humanize-duration'
import { useAuth, useUser } from '@clerk/clerk-react';
import axios from 'axios';
import { toast } from 'react-toastify';

export const AppContext = createContext()

export const AppContextProvider = (props) => {

	const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(/\/$/, '') || 'http://localhost:5000'

	const currency = import.meta.env.VITE_CURRENCY 
	const navigate = useNavigate()

	const {getToken} = useAuth()
	const {user, isLoaded} = useUser()

	const [allCourses, setAllCourses] = useState([])
	const [isEducator, setIsEducator] = useState(false)
	const [enrolledCourses, setEnrolledCourses] = useState([])
	const [userData, setUserData] = useState(null)

	 // Assuming the user is an educator for demonstration purposes. In a real application, this would be determined by the user's role or permissions.

	//Fetch all courses 
	const fetchAllCourses = async () => {
		try{
			const {data} = await axios.get(backendUrl + '/api/course/all');

			if(data.success){
				setAllCourses(data.courses)
			}
			else{
				toast.error(data.message)
			}
		}catch(error){
			toast.error(error.message)
		}
	}

    //Fetch user data
	const fetchUserData = async () => {

		setIsEducator(user?.publicMetadata?.role === 'educator')

		try{
			const token = await getToken();

			const {data} = await axios.post(backendUrl + '/api/user/sync', {}, {
				headers: {
					Authorization: `Bearer ${token}`
				}
			})

			if(data.success){
				setUserData(data.user)
				await fetchUserEnrolledCourses()
			}else{
				toast.error(data.message)
			}
	}catch(error){
		toast.error(error.message)
	}
}


	//Function to calculate average rating of a course
	const calculateRating = (course) => {
		if(course.courseRatings.length === 0){
			return 0;
		} 
		let totalRating = 0;
		course.courseRatings.forEach(rating => {
			totalRating += rating.rating;
		})
		return Math.floor(totalRating / course.courseRatings.length);
	}

	//Function to calculate course Chapter Time
	const calculateChapterTime = (chapter)=>{
		let time = 0;
		chapter.chapterContent.map(lecture => time += lecture.lectureDuration 
		)
		return humanizeDuration(time * 60 * 1000, {units: ["h", "m"]})
	}

	//Function to calculate course Duration
	const calculateCourseDuration = (course) => {
		let time = 0;
		course.courseContent.map((chapter) => chapter.chapterContent.map((lecture) => time += lecture.lectureDuration
			)
		)
		return humanizeDuration(time * 60 * 1000, { units: ["h", "m"] })
	}

	//Function calculate to No. of Lectures in the course
	const calculateNoOfLectures = useCallback((course)=>{
		let totalLectures =0;
		course.courseContent.forEach(chapter => {
			if(Array.isArray(chapter.chapterContent)){
				totalLectures += chapter.chapterContent.length;
			}
		});
		return totalLectures;
	}, [])

	//Fetch User Enrolled Courses
	const fetchUserEnrolledCourses = useCallback(async ()=>{
		try{
			const token = await getToken();
			const {data} = await axios.get(backendUrl + '/api/user/enrolled-courses', {
				headers: {
					Authorization: `Bearer ${token}`
				}
			})
			if(data.success){
				setEnrolledCourses(data.enrolledCourses.reverse())
			}else{
				toast.error(data.message)
			}
		}catch(error){
			toast.error(error.message)
		}
	}, [backendUrl, getToken])

	useEffect(() => {
		fetchAllCourses()
	}, [])

	useEffect(() => {
		if (!isLoaded) return

		if (user) {
			fetchUserData()
		} else {
			setIsEducator(false)
			setUserData(null)
			setEnrolledCourses([])
		}
	}, [user, isLoaded])


	const value = {
		currency, allCourses, navigate, calculateRating, isEducator, setIsEducator,calculateNoOfLectures, calculateCourseDuration, calculateChapterTime, enrolledCourses, fetchUserEnrolledCourses,backendUrl , userData, setUserData,getToken, fetchAllCourses
    }

	return (
		<AppContext.Provider value={value}>
			{props.children}
		</AppContext.Provider>
	)
}
