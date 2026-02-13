
import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, where, limit, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import { Post, UserProfile, Ad } from '../../types';
import CreatePost from './CreatePost';
import PostCard from './PostCard';
import { Link } from 'react-router-dom';

interface Props {
  profile: UserProfile;
}

const Home: React.FC<Props> = ({ profile }) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [ads, setAds] = useState<Ad[]>([]);

  useEffect(() => {
    // Fetch latest posts
    const q = query(collection(db, 'posts'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedPosts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post));
      setPosts(fetchedPosts.sort((a, b) => b.createdAt - a.createdAt));
      setLoading(false);
    });
    
    // Fetch Sponsored Ads
    const unsubAds = onSnapshot(doc(db, 'system', 'settings'), (snap) => {
      if (snap.exists()) {
        const allAds: Ad[] = snap.data().sponsoredAds || [];
        setAds(allAds.filter(ad => ad.expiryDate > Date.now()));
      }
    });

    return () => {
      unsubscribe();
      unsubAds();
    };
  }, []);

  if (!profile) return null;

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 px-2 md:px-4">
      {/* Main Feed */}
      <div className="lg:col-span-8 space-y-4">
        <CreatePost profile={profile} />

        {/* Mobile Sponsored Section (Visible only on Mobile/Tablet) */}
        {ads.length > 0 && (
          <div className="lg:hidden bg-white rounded-2xl p-4 border shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3 flex items-center">
              <i className="fas fa-ad mr-2 text-blue-500"></i> Sponsored
            </h3>
            <div className="flex space-x-4 overflow-x-auto pb-2 scrollbar-hide">
              {ads.map(ad => (
                <a key={ad.id} href={ad.targetUrl} target="_blank" rel="noreferrer" className="flex-shrink-0 w-64 group">
                  <div className="aspect-video rounded-xl overflow-hidden border shadow-sm mb-2">
                    <img src={ad.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform" alt={ad.title} />
                  </div>
                  <p className="font-bold text-xs truncate text-gray-800">{ad.title}</p>
                  <p className="text-[10px] text-blue-500 font-medium truncate">{new URL(ad.targetUrl).hostname}</p>
                </a>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <div className="bg-white p-10 rounded-2xl shadow-sm text-center border">
            <i className="fas fa-circle-notch fa-spin text-blue-600 text-3xl mb-2"></i>
            <p className="text-gray-500 font-medium">Fetching feed...</p>
          </div>
        ) : (
          posts.map(post => <PostCard key={post.id} post={post} currentUser={profile} />)
        )}
      </div>

      {/* Desktop Sidebar (Hidden on Mobile) */}
      <div className="hidden lg:block lg:col-span-4 space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border p-5 sticky top-20">
          <h3 className="font-black text-xs uppercase tracking-widest text-gray-400 mb-4 flex items-center">
            <i className="fas fa-bullhorn mr-2 text-blue-500"></i> Sponsored
          </h3>
          <div className="space-y-5">
            {ads.length > 0 ? ads.map(ad => (
              <a key={ad.id} href={ad.targetUrl} target="_blank" rel="noreferrer" className="block group">
                <div className="rounded-xl overflow-hidden border shadow-sm mb-3 aspect-video bg-gray-50">
                  <img src={ad.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt={ad.title} />
                </div>
                <p className="font-bold text-sm group-hover:text-blue-600 transition-colors line-clamp-2 leading-snug">{ad.title}</p>
                <p className="text-[11px] text-gray-400 mt-1 font-medium">{new URL(ad.targetUrl).hostname}</p>
              </a>
            )) : (
              <div className="text-center py-10 text-gray-400 text-xs italic bg-gray-50 rounded-xl border border-dashed">
                No active ads
              </div>
            )}
          </div>
          
          <div className="mt-8 pt-6 border-t text-[10px] text-gray-400 space-x-2">
            <a href="#" className="hover:underline">Privacy</a>
            <span>·</span>
            <a href="#" className="hover:underline">Terms</a>
            <span>·</span>
            <a href="#" className="hover:underline">Ads</a>
            <span>·</span>
            <span>Social Connect © 2025</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
