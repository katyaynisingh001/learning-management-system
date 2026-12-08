import { useContext, useRef, useState, useEffect } from 'react'
import Quill from 'quill'
import axios from 'axios'
import { toast } from 'react-toastify'
import { assets } from '../../assets/assets';
import { AppContext } from '../../context/AppContext'

const AddCourse = () => {

  const { backendUrl, getToken } = useContext(AppContext)

  const quillRef = useRef(null);
  const editorRef = useRef(null);

  const [courseTitle, setCourseTitle] = useState('')
  const [coursePrice, setCoursePrice] = useState(0)
  const [discount, setDiscount] = useState(0)
  const [image, setImage] = useState(null)
  const [useProjectThumbnail, setUseProjectThumbnail] = useState(false)
  const [chapters, setChapters] = useState([]);
  const [showPopup, setShowPopup] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitMessage, setSubmitMessage] = useState('')
  const [cloudinaryUploadDenied, setCloudinaryUploadDenied] = useState(false)
  const [currentChapterId, setCurrentChapterId] = useState(null);

  const [lectureDetails, setLectureDetails] = useState(
    {
      lectureTitle: '',
      lectureDuration: '',
      lectureUrl: '',
      isPreviewFree: false,
    }
  )

  const handleChapter = (action, chapterId) => {
    if (action === 'add') {
      const title = prompt('Enter chapter name:');
      if (title) {
        const newChapter = {
          chapterId: crypto.randomUUID(),
          chapterTitle: title,
          chapterContent: [],
          collapsed: false,
          chapterOrder: chapters.length > 0 ? chapters.slice(-1)[0].chapterOrder + 1 : 1,
        };
        setChapters([...chapters, newChapter]);
      }
    } else if (action === 'remove') {
      setChapters(chapters.filter(chapter => chapter.chapterId !== chapterId));
    } else if (action === 'toggle') {
      setChapters(chapters.map((chapter) => (chapter.chapterId === chapterId) ? { ...chapter, collapsed: !chapter.collapsed } : chapter
      )
      );
    }
  };

  const handleLecture = (action, chapterId, lectureIndex) => {
  if (action === 'add') {
    setCurrentChapterId(chapterId);
    setShowPopup(true);
  } else if (action === 'remove') {
    setChapters(
      chapters.map((chapter) => {
        if (chapter.chapterId === chapterId) {
          chapter.chapterContent.splice(lectureIndex, 1);
        }
        return chapter;
      })
    );
  }
};

const addLecture = () => {
  setChapters(
    chapters.map((chapter) => {
      if (chapter.chapterId === currentChapterId) {
        const newLecture = {
          ...lectureDetails, lectureOrder: chapter.chapterContent.length > 0 ? chapter.chapterContent.slice(-1)[0].lectureOrder + 1 : 1,
          lectureId: crypto.randomUUID(),
        };
        chapter.chapterContent.push(newLecture);
      }
      return chapter;
    })
  );
  setShowPopup(false);
  setLectureDetails({
    lectureTitle: '',
    lectureDuration: '',
    lectureUrl: '',
    isPreviewFree: false,
  });
};

const handleSubmit = async (e) => {
  e.preventDefault()
  if (isSubmitting) return

  setSubmitMessage('')
setCloudinaryUploadDenied(false)
try{
    if(!image && !useProjectThumbnail){
      const message = 'Please select a thumbnail image'
      setSubmitMessage(message)
      toast.error(message)
      return
    }
    setIsSubmitting(true)
    const courseData = {
      courseTitle,
      courseDescription: quillRef.current.root.innerHTML,
      coursePrice : Number(coursePrice),
      discount : Number(discount),
      courseContent: chapters.map((chapter) => ({
        chapterID: chapter.chapterId,
        chapterOrder: Number(chapter.chapterOrder),
        chapterTitle: chapter.chapterTitle,
        chapterContent: chapter.chapterContent.map((lecture) => ({
          lectureID: lecture.lectureId,
          lectureTitle: lecture.lectureTitle,
          lectureDuration: Number(lecture.lectureDuration),
          lectureUrl: lecture.lectureUrl,
          isPreviewFree: lecture.isPreviewFree,
          lectureOrder: Number(lecture.lectureOrder),
        })),
      })),
    }

    const formData = new FormData()
    formData.append('courseData', JSON.stringify(courseData))
    if (useProjectThumbnail) {
      formData.append('courseThumbnailUrl', assets.course_3_thumbnail)
    } else {
      formData.append('image', image)
    }

    const token = await getToken()
    const {data} = await axios.post(backendUrl + '/api/educator/add-course', formData, {headers: {Authorization: `Bearer ${token}`}})
    if(data.success){
      const message = data.message || 'Course added successfully.'
      setSubmitMessage(message)
      toast.success(message)
      setCourseTitle('')
      setCoursePrice(0)
      setDiscount(0)
      setImage(null)
      setUseProjectThumbnail(false)
      setChapters([])
      quillRef.current.root.innerHTML = ''
    }else{

      toast.error(data.message)
    }
  }catch(error){
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    const errorCode = axios.isAxiosError(error) ? error.response?.data?.code : undefined
    const message = (axios.isAxiosError(error) ? error.response?.data?.message : undefined)
      || (error instanceof Error ? error.message : undefined)
      || 'Unable to add course.'
    setCloudinaryUploadDenied(errorCode === 'CLOUDINARY_UPLOAD_FORBIDDEN')
    console.error(`Failed to add course${status ? ` (HTTP ${status})` : ''}: ${message}`)
    setSubmitMessage(message)
    toast.error(message)
  }finally{
    setIsSubmitting(false)
  }
};

  useEffect(() => {
    // Initialize Quill only once
    if (!quillRef.current && editorRef.current) {
      quillRef.current = new Quill(editorRef.current, {
        theme: 'snow'
      });
    }
  }, []);

  return (
    <div className='h-screen overflow-scroll flex flex-col items-start justify-between md:p-8 md:pb-0 p-4 pt-8 pb-0'>
      <form onSubmit={handleSubmit} className='flex flex-col gap-4 w-full max-w-md text-gray-500'>
        <div className='flex flex-col gap-1'>
          <p>Course Title</p>
          <input onChange={(e) => setCourseTitle(e.target.value)}
            type="text"
            value={courseTitle} placeholder='Type here...' className='outline-none md:py-2.5 py-2 px-3 rounded border border-gray-500' required />
        </div>
        <div className='flex flex-col gap-1'>
          <p>Course Description</p>
          <div ref={editorRef}>
          </div>

          <div className='flex items-center justify-between flex-wrap'>
            <div className='flex flex-col gap-1'>
              <p>Course Price</p>
              <input onChange={(e) => setCoursePrice(e.target.value)}
                type="number"
                value={coursePrice}
                placeholder='0'
                className='outline-none md:py-2.5 py-2 w-28 px-3 rounded border border-gray-500'
                required />
            </div>

            <div className='flex md:flex-row flex-col items-center gap-3'>
              <p>Course Thumbnail</p>
              <label htmlFor="thumbnailImage" className='flex items-center gap-3'>
                <img src={assets.file_upload_icon} alt="" className='p-3 bg-blue-500 rounded' />
                <input type="file" id="thumbnailImage" onChange={e => {
                  setImage(e.target.files[0] || null)
                  setUseProjectThumbnail(false)
                  setCloudinaryUploadDenied(false)
                }} accept='image/*' hidden />
                {image && <img className='max-h-10' src={URL.createObjectURL(image)} alt="" />}
              </label>
            </div>
          </div>
          <label className='flex items-center gap-2'>
            <input
              type='checkbox'
              checked={useProjectThumbnail}
              onChange={e => {
                setUseProjectThumbnail(e.target.checked)
                setCloudinaryUploadDenied(false)
                if (e.target.checked) setImage(null)
              }}
            />
            Use the existing course_3.png thumbnail (avoids Cloudinary upload)
          </label>
          {useProjectThumbnail && (
            <img className='max-h-24 w-fit rounded' src={assets.course_3_thumbnail} alt='Selected course thumbnail' />
          )}

          <div className='flex flex-col gap-1'>
            <p>Discount %</p>
            <input onChange={(e) => setDiscount(e.target.value)}
              type="number"
              value={discount}
              placeholder='0' min={0} max={100}
              className='outline-none md:py-2.5 py-2 w-28 px-3 rounded border border-gray-500'
              required />
          </div>

          {/* Adding Chapters & Lectures */}

          <div>
            {chapters.map((chapter, chapterIndex) => (
              <div
                key={chapterIndex}
                className="bg-white border rounded-lg mb-4"
              >
                <div className="flex justify-between items-center p-4 border-b">
                  <div className="flex items-center">
                    <img onClick={() => handleChapter('toggle', chapter.chapterId)}
                      src={assets.dropdown_icon}
                      width={14}
                      alt=""
                      className={`mr-2 cursor-pointer transition-all ${chapter.collapsed && "rotate-90"
                        }`}
                    />
                    <span className="font-semibold">
                      {chapterIndex + 1} {chapter.chapterTitle}
                    </span>
                  </div>
                  <span className="text-gray-500">
                    {chapter.chapterContent.length} Lectures
                  </span>
                  <img onClick={() => handleChapter('remove', chapter.chapterId)} src={assets.cross_icon} alt="" className="cursor-pointer" />
                </div>
                {!chapter.collapsed && (
                  <div className="p-4">
                    {chapter.chapterContent.map((lecture, lectureIndex) => (
                      <div key={lectureIndex} className="flex justify-between items-center mb-2">
                        <span>{lectureIndex + 1} {lecture.lectureTitle} - {lecture.lectureDuration} mins - <a href={lecture.lectureUrl} target='_blank' className='text-blue-500'>Link</a> - {lecture.isPreviewFree ? 'Free Preview' : 'Paid'}</span>
                        <img src={assets.cross_icon} alt="" onClick={() => handleLecture('remove', chapter.chapterId, lectureIndex)} className="cursor-pointer" />
                      </div>
                    ))}
                    <div className='inline-flex bg-gray-100 p-2 rounded cursor-pointer mt-2' onClick={() => handleLecture('add', chapter.chapterId)}>+ Add Lecture</div>
                  </div>
                )}
              </div>
            ))}
            <div className='flex justify-center items-center bg-blue-100 p-2 rounded-lg cursor-pointer' onClick={() => handleChapter('add')}>+ Add Chapter</div>

            {showPopup && (
              <div className="fixed inset-0 flex items-center justify-center bg-gray-800 bg-opacity-50">
                <div className="bg-white text-gray-700 p-4 rounded relative w-full max-w-80">
                  <h2 className="text-lg font-semibold mb-4">Add Lecture</h2>

                  <div className="mb-2">
                    <p>Lecture Title</p>
                    <input
                      type="text" className='mt-1 block w-full border rounded py-1 px-2' value={lectureDetails.lectureTitle} onChange={(e) => setLectureDetails({ ...lectureDetails, lectureTitle: e.target.value })} />
                  </div>

                  <div className="mb-2">
                    <p>Duration (minutes)</p>
                    <input
                      type="text" className='mt-1 block w-full border rounded py-1 px-2' value={lectureDetails.lectureDuration} onChange={(e) => setLectureDetails({ ...lectureDetails, lectureDuration: e.target.value })} />
                  </div>

                  <div className="mb-2">
                    <p>Lecture URL</p>
                    <input
                      type="text" className='mt-1 block w-full border rounded py-1 px-2' value={lectureDetails.lectureUrl} onChange={(e) => setLectureDetails({ ...lectureDetails, lectureUrl: e.target.value })} />
                  </div>

                  <div className="mb-2">
                    <p>Is Preview Free?</p>
                    <input
                      type="checkbox" className='mt-1 block w-full border rounded py-1 px-2' checked={lectureDetails.isPreviewFree} onChange={(e) => setLectureDetails({ ...lectureDetails, isPreviewFree: e.target.checked })} />
                  </div>

                  <button type='button' className='w-full bg-blue-400 text-white px-4 py-2 rounded' onClick={addLecture}>Add</button>

                  <img onClick={() => setShowPopup(false)} src={assets.cross_icon} className="absolute top-4 right-4 w-4 cursor-pointer" alt="" />
                </div>
              </div>
            )}
          </div>

          <button type='submit' disabled={isSubmitting} className='bg-black text-white w-max py-2.5 px-8 rounded my-4 disabled:opacity-60'>
            {isSubmitting ? 'ADDING...' : 'ADD'}
          </button>
          {submitMessage && <p role='status'>{submitMessage}</p>}
          {cloudinaryUploadDenied && (
            <button
              type='button'
              className='text-left text-blue-600 underline'
              onClick={() => {
                setImage(null)
                setUseProjectThumbnail(true)
                setCloudinaryUploadDenied(false)
              }}
            >
              Retry with the existing course thumbnail
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

export default AddCourse