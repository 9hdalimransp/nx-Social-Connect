
import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { Post, UserProfile } from '../../types';
import PostCard from './PostCard';

interface Props {
  user: UserProfile | null;
}

const SinglePost: React.FC<Props> = ({ user }) => {
  const { postId } = useParams<{ postId: string }>();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPost = async () => {
      if (!postId) return;
      setLoading(true);
      const docSnap = await getDoc(doc(db, 'posts', postId));
      if (docSnap.exists()) {
        setPost({ id: docSnap.id, ...docSnap.data() } as Post);
      }
      setLoading(false);
    };
    fetchPost();
  }, [postId]);

  if (loading) return (
    <div className="flex justify-center p-20">
      <i className="fas fa-circle-notch fa-spin text-blue-600 text-4xl"></i>
    </div>
  );

  if (!post) return (
    <div className="max-w-xl mx-auto mt-10 p-10 bg-white rounded-lg shadow text-center">
      <i className="fas fa-exclamation-triangle text-red-500 text-4xl mb-4"></i>
      <h2 className="text-xl font-bold">Post not found</h2>
      <p className="text-gray-500 mt-2">The post might have been deleted or is private.</p>
      <Link to="/" className="inline-block mt-4 text-blue-600 font-bold hover:underline">Go to Home</Link>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto py-4">
      {!user && (
        <div className="bg-blue-600 text-white p-4 rounded-lg mb-6 flex items-center justify-between shadow-lg">
          <div>
            <p className="font-bold text-lg">See more on Social Connect</p>
            <p className="text-sm opacity-90">Log in or create an account to like and comment.</p>
          </div>
          <Link to="/login" className="bg-white text-blue-600 px-6 py-2 rounded-lg font-bold hover:bg-gray-100">Log In</Link>
        </div>
      )}
      
      <PostCard post={post} currentUser={user || undefined} />
    </div>
  );
};

export default SinglePost;
