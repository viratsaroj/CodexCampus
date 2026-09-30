import { useNavigate } from 'react-router-dom';
import { Search, Lock, Users } from 'lucide-react';

const cards = [
  {
    title: 'Discover',
    color: 'cyan',
    to: '/explore',
    icon: Search,
    desc: 'Browse a growing library of real campus projects. Filter by tech stack, domain, or keyword — find inspiration, understand how things were built, and stand on the shoulders of your peers.',
  },
  {
    title: 'Preserve',
    color: 'blue',
    to: '/add-to-vault',
    icon: Lock,
    desc: "Every project you build deserves to outlive the semester. Archive your work so it's always accessible — to future you, to your team, and to the students who come after you.",
  },
  {
    title: 'Collaborate',
    color: 'emerald',
    to: '/explore',
    icon: Users,
    desc: 'Find the right people for your next idea. Connect with students who share your stack, form teams for hackathons, or pick up a project that needs a fresh set of hands.',
  },
];

const colorMap = {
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
  const token = localStorage.getItem('token');

  const handleCardClick = (to) => {
    if (token) {
      navigate(to);
    } else {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] text-center space-y-6 relative">
      <h1 className="text-5xl md:text-7xl font-extrabold p-2 animate-pulse-slow leading-tight">
        <span className="text-white">Your projects.</span>
        {' '}
        <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400">
          Your campus legacy.
        </span>
      </h1>
      <p className="text-xl text-gray-300 max-w-2xl leading-relaxed">
        A shared vault for every student — from first-year experiments to capstone work. Showcase what you've built, discover what your peers are working on, and keep great ideas alive.
      </p>

      <div className="pt-10 flex flex-col sm:flex-row gap-6 flex-wrap justify-center">
        {cards.map((card) => {
          const c = colorMap[card.color];
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              onClick={() => handleCardClick(card.to)}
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
