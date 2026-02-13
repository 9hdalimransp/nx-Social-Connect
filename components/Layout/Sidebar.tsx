
import React from 'react';
import { Link } from 'react-router-dom';
import { UserProfile } from '../../types';
import { VerifyBadge } from '../../constants';

interface Props {
  profile: UserProfile;
}

const Sidebar: React.FC<Props> = ({ profile }) => {
  const menuItems = [
    { label: 'Friends', icon: 'fas fa-user-friends', color: 'text-blue-500', path: '/friends' },
    { label: 'Groups', icon: 'fas fa-users', color: 'text-blue-600', path: '/groups' },
    { label: 'Marketplace', icon: 'fas fa-store', color: 'text-blue-400', path: '/' },
    { label: 'Watch', icon: 'fas fa-tv', color: 'text-blue-500', path: '/' },
    { label: 'Saved', icon: 'fas fa-bookmark', color: 'text-purple-500', path: '/' },
  ];

  if (!profile) return null;
  const defaultAvatar = `https://ui-avatars.com/api/?name=${profile.name}`;

  return (
    <div className="p-2 pt-4">
      <Link to={`/profile/${profile.username}`} className="flex items-center space-x-3 p-3 hover:bg-gray-200 rounded-xl cursor-pointer transition shadow-sm bg-white mb-4">
        <img src={profile.profilePic || defaultAvatar} className="w-10 h-10 rounded-xl object-cover border" alt="" />
        <span className="font-extrabold flex items-center text-sm">
          {profile.name}
          {profile.isVerified && <VerifyBadge />}
        </span>
      </Link>

      <div className="space-y-1">
        {menuItems.map((item, idx) => (
          <Link key={idx} to={item.path} className="flex items-center space-x-3 p-3 hover:bg-gray-200 rounded-xl cursor-pointer transition">
            <div className={`w-9 h-9 flex items-center justify-center text-xl ${item.color} bg-white shadow-sm rounded-xl`}>
              <i className={item.icon}></i>
            </div>
            <span className="font-bold text-sm text-gray-700">{item.label}</span>
          </Link>
        ))}
      </div>
      
      <button className="flex items-center space-x-3 p-3 hover:bg-gray-200 rounded-xl w-full transition mt-2">
        <div className="w-9 h-9 flex items-center justify-center text-xl bg-gray-300 rounded-xl">
          <i className="fas fa-chevron-down"></i>
        </div>
        <span className="font-bold text-sm text-gray-500">See more</span>
      </button>

      <hr className="my-6 border-gray-300" />
      
      <h3 className="px-3 text-gray-400 text-[10px] font-black uppercase tracking-widest mb-3">Your shortcuts</h3>
      <Link to="/groups" className="flex items-center space-x-3 p-3 hover:bg-gray-200 rounded-xl cursor-pointer transition">
        <div className="w-10 h-10 flex items-center justify-center bg-gray-900 text-white rounded-xl shadow-md">
          <i className="fas fa-globe-asia"></i>
        </div>
        <span className="font-bold text-sm">All User Group</span>
      </Link>
    </div>
  );
};

export default Sidebar;
