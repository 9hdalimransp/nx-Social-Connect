
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
// Directly using @firebase/auth for reliable named export resolution
import { createUserWithEmailAndPassword } from '@firebase/auth';
import { doc, setDoc, getDocs, collection, query, where, updateDoc, arrayUnion } from 'firebase/firestore';
import { auth, db } from '../../firebase';

const Register: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const usernameClean = formData.username.toLowerCase().replace(/\s/g, '');
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const usernameCheck = await getDocs(query(collection(db, 'users'), where('username', '==', usernameClean)));
      if (!usernameCheck.empty) {
        setError('This username is already taken');
        setLoading(false);
        return;
      }

      const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
      const user = userCredential.user;

      const userData = {
        uid: user.uid,
        name: formData.name,
        username: usernameClean,
        email: formData.email,
        phone: formData.phone,
        friends: [],
        friendRequestsReceived: [],
        friendRequestsSent: [],
        telegramMsgCount: 0,
        createdAt: Date.now(),
        socialLinks: []
      };

      await setDoc(doc(db, 'users', user.uid), userData);

      // Auto-join All User Group
      try {
        await updateDoc(doc(db, 'groups', 'global_chat'), {
          members: arrayUnion(user.uid)
        });
      } catch (err) {
        console.error("Global group join failed, might not exist yet");
      }

      navigate('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 border">
        <div className="text-center mb-8">
          <h1 className="text-blue-600 text-4xl font-extrabold">Social Connect</h1>
          <p className="text-gray-500 mt-2">Create a new account</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <input 
            type="text" placeholder="Full Name" required 
            className="w-full p-3 border rounded-lg bg-gray-50 focus:bg-white outline-none focus:ring-1 focus:ring-blue-500"
            value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}
          />
          <input 
            type="text" placeholder="Username" required 
            className="w-full p-3 border rounded-lg bg-gray-50 focus:bg-white outline-none focus:ring-1 focus:ring-blue-500"
            value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})}
          />
          <input 
            type="email" placeholder="Email Address" required 
            className="w-full p-3 border rounded-lg bg-gray-50 focus:bg-white outline-none focus:ring-1 focus:ring-blue-500"
            value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})}
          />
          <input 
            type="tel" placeholder="Phone Number" required 
            className="w-full p-3 border rounded-lg bg-gray-50 focus:bg-white outline-none focus:ring-1 focus:ring-blue-500"
            value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})}
          />
          <input 
            type="password" placeholder="Password" required 
            className="w-full p-3 border rounded-lg bg-gray-50 focus:bg-white outline-none focus:ring-1 focus:ring-blue-500"
            value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})}
          />
          <input 
            type="password" placeholder="Confirm Password" required 
            className="w-full p-3 border rounded-lg bg-gray-50 focus:bg-white outline-none focus:ring-1 focus:ring-blue-500"
            value={formData.confirmPassword} onChange={e => setFormData({...formData, confirmPassword: e.target.value})}
          />

          <button 
            type="submit" disabled={loading}
            className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700 transition shadow-lg disabled:bg-gray-300"
          >
            {loading ? 'Creating Account...' : 'Sign Up'}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t text-center">
          <Link to="/login" className="text-blue-600 font-semibold hover:underline">
            Already have an account? Log In
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
