import React, { useState } from 'react';
import './global.css';
import InterviewPage from './components/InterviewPage';

const ROLES = [
  { slug: 'backend',      name: 'Backend Developer',    icon: '⚙️'  },
  { slug: 'frontend',     name: 'Frontend Developer',   icon: '🎨'  },
  { slug: 'data_science', name: 'Data Scientist',        icon: '📊'  },
  { slug: 'devops',       name: 'DevOps Engineer',       icon: '🚀'  },
  { slug: 'ml_engineer',  name: 'ML Engineer',           icon: '🧠'  },
  { slug: 'mobile',       name: 'Mobile Developer',      icon: '📱'  },
  { slug: 'cloud',        name: 'Cloud Architect',       icon: '☁️'  },
  { slug: 'security',     name: 'Security Engineer',     icon: '🔐'  },
];

export default function App() {
  const [selectedRole, setSelectedRole] = useState('backend');

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <InterviewPage role={selectedRole} roles={ROLES} onRoleChange={setSelectedRole} />
    </div>
  );
}