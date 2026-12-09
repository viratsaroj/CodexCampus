import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, Lock, Users, type LucideIcon } from 'lucide-react';
import { getValidToken } from '../utils/api';

interface Card {
  title: string;
  color: 'cyan' | 'blue' | 'emerald';
  to: string;
  icon: LucideIcon;
  desc: string;
}

const cards: Card[] = [
  {
    title: 'Discover',
    color: 'cyan',
    to: '/explore',
    icon: Search,
    desc: 'Search the campus vault for inspiration. Filter real projects by your favorite tech stacks, reuse shared campus code, and learn exactly how your peers built their prototypes.',
  },
  {
    title: 'Preserve',
    color: 'blue',
    to: '/add-to-vault',
    icon: Lock,
    desc: "Drop your code and claim your spot. Archive your late-night hacks and major projects so your hard work doesn't disappear, leaving a permanent digital legacy for the campus.",
  },
  {
    title: 'Collaborate',
    color: 'emerald',
    to: '/explore',
    icon: Users,
    desc: 'Stop building in a silo. Find top developers with the exact skills you need, recruit maintainers to keep your old code alive, or build your dream team for the next hackathon.',
  },
];

const colorMap: Record<Card['color'], { title: string; icon: string; glow: string }> = {
  cyan: {
    title: 'text-cyan-400 group-hover:text-cyan-300',
    icon: 'text-cyan-400/70 group-hover:text-cyan-300',
    glow: 'hover:shadow-[0_0_30px_rgba(6,182,212,0.3)] hover:border-cyan-500/50',
  },
  blue: {
    title: 'text-blue-400 group-hover:text-blue-300',
    icon: 'text-blue-400/70 group-hover:text-blue-300',
    glow: 'hover:shadow-[0_0_30px_rgba(59,130,246,0.3)] hover:border-blue-500/50',
  },
  emerald: {
    title: 'text-emerald-400 group-hover:text-emerald-300',
    icon: 'text-emerald-400/70 group-hover:text-emerald-300',
    glow: 'hover:shadow-[0_0_30px_rgba(16,185,129,0.3)] hover:border-emerald-500/50',
  },
};

const Home = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const token = getValidToken();

  // Open the login modal automatically when redirected here with ?login=1
  // (e.g. from the blog navbar when the user is not authenticated)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('login') === '1') {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
    }
  }, [location.search]);
  const role = (() => {
    try {
      const raw = localStorage.getItem('user');
      return raw ? (JSON.parse(raw) as { role?: string }).role ?? '' : '';
    } catch { return ''; }
  })();

  const handleCardClick = (cardTitle: string, to: string) => {
    if (!token) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      return;
    }
    if (role === 'faculty') {
      // Faculty cannot add to vault; route them to their department view instead
      if (cardTitle === 'Preserve') {
        navigate('/dashboard?tab=department');
        return;
      }
    }
    navigate(to);
  };

  return (
    <div className="flex flex-col items-center justify-center text-center space-y-6 relative">
      <h1 className="text-5xl md:text-7xl font-extrabold p-2 animate-pulse-slow leading-tight">
        <span className="text-white">Build it today.</span>
        {' '}
        <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400">
          Leave it for tomorrow.
        </span>
      </h1>
      <p className="text-xl text-gray-300 max-w-2xl leading-relaxed">
        A living knowledge base for every student. Share what you built, discover what others have created, and carry forward the ideas that matter most on your campus.
      </p>

      <div className="pt-10 flex flex-col sm:flex-row gap-6 flex-wrap justify-center">
        {cards.map((card) => {
          const c = colorMap[card.color];
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              onClick={() => handleCardClick(card.title, card.to)}
              className={`group glass p-8 rounded-2xl w-72 hover:-translate-y-2 ${c.glow} transition-all duration-300 cursor-pointer flex flex-col items-center text-center`}
            >
              <Icon size={32} className={`mb-3 ${c.icon} transition-colors`} strokeWidth={1.5} />
              <h3 className={`text-3xl font-bold ${c.title} transition-colors`}>{card.title}</h3>
              <p className="text-sm mt-3 text-gray-300 group-hover:text-white transition-colors leading-relaxed">
                {card.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Home;
