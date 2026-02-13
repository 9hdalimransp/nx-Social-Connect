
import React, { useState, useRef } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { UserProfile } from '../../types';
import { uploadToImgBD } from '../../services/imageService';
import { STYLED_POST_BACKGROUNDS } from '../../constants';

interface Props {
  profile: UserProfile;
}

const CreatePost: React.FC<Props> = ({ profile }) => {
  const [content, setContent] = useState('');
  const [type, setType] = useState<'text' | 'styled' | 'image'>('text');
  const [selectedBg, setSelectedBg] = useState(STYLED_POST_BACKGROUNDS[0]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePost = async () => {
    if (!content && !imagePreview) return;

    setUploading(true);
    try {
      let imageUrl = '';
      if (imagePreview && fileInputRef.current?.files?.[0]) {
        const uploaded = await uploadToImgBD(fileInputRef.current.files[0]);
        if (uploaded) imageUrl = uploaded;
      }

      await addDoc(collection(db, 'posts'), {
        authorId: profile.uid,
        authorName: profile.name,
        authorUsername: profile.username,
        authorPic: profile.profilePic || '',
        authorIsVerified: !!profile.isVerified,
        type: imagePreview ? 'image' : (type === 'styled' ? 'styled' : 'text'),
        content,
        background: type === 'styled' ? selectedBg : null,
        imageUrl,
        likes: [],
        comments: [],
        createdAt: Date.now(),
        visibility: 'public'
      });

      // Reset state
      setContent('');
      setImagePreview(null);
      setType('text');
    } catch (error) {
      alert('Post failed. Try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        setType('image');
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-4">
      <div className="flex space-x-2 border-b pb-3">
        <img src={profile.profilePic || 'https://picsum.photos/200'} className="w-10 h-10 rounded-full object-cover" alt="" />
        <button 
          onClick={() => setType('text')}
          className="flex-1 text-left bg-gray-100 hover:bg-gray-200 rounded-full px-4 py-2 text-gray-500"
        >
          What's on your mind, {profile.name.split(' ')[0]}?
        </button>
      </div>

      <div className="mt-3">
        {type === 'styled' ? (
          <div 
            className="w-full h-64 rounded-lg p-6 flex items-center justify-center text-white text-center text-2xl font-bold shadow-inner overflow-hidden"
            style={{ background: selectedBg }}
          >
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="bg-transparent w-full h-full outline-none placeholder-white/70 text-center resize-none flex items-center"
              placeholder="Write something..."
            />
          </div>
        ) : (
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full p-2 outline-none text-lg resize-none min-h-[100px]"
            placeholder="Write something..."
          />
        )}

        {imagePreview && (
          <div className="relative mt-2">
            <img src={imagePreview} className="w-full h-64 object-cover rounded-lg" alt="" />
            <button 
              className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full hover:bg-black/70"
              onClick={() => {setImagePreview(null); setType('text')}}
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
        )}

        {type === 'styled' && (
          <div className="flex space-x-2 mt-2 overflow-x-auto pb-2">
            {STYLED_POST_BACKGROUNDS.map((bg, idx) => (
              <div 
                key={idx}
                onClick={() => setSelectedBg(bg)}
                className={`w-8 h-8 rounded-md cursor-pointer border-2 ${selectedBg === bg ? 'border-blue-500' : 'border-transparent'}`}
                style={{ background: bg }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-between mt-3 pt-3 border-t">
        <button 
          className="flex-1 flex items-center justify-center space-x-2 hover:bg-gray-100 p-2 rounded-lg text-gray-600 font-semibold"
          onClick={() => setType('styled')}
        >
          <i className="fas fa-palette text-pink-500"></i>
          <span>Stylized</span>
        </button>
        <button 
          className="flex-1 flex items-center justify-center space-x-2 hover:bg-gray-100 p-2 rounded-lg text-gray-600 font-semibold"
          onClick={() => fileInputRef.current?.click()}
        >
          <i className="fas fa-image text-green-500"></i>
          <span>Photo</span>
        </button>
        <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageChange} />
        
        <button 
          disabled={(!content && !imagePreview) || uploading}
          onClick={handlePost}
          className="bg-blue-600 text-white px-6 py-1 rounded-md font-semibold disabled:bg-gray-300"
        >
          {uploading ? <i className="fas fa-spinner fa-spin"></i> : 'Post'}
        </button>
      </div>
    </div>
  );
};

export default CreatePost;
