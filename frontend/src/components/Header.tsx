import { Trophy } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Header() {
  return (
    <header className="relative py-8 px-4 text-center overflow-hidden">
      {/* Decorative elements */}
      <div className="absolute inset-0 flex items-center justify-center opacity-10">
        <div className="w-96 h-96 rounded-full bg-gradient-radial from-wc-gold to-transparent blur-3xl" />
      </div>
      
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10"
      >
        <div className="flex items-center justify-center gap-4 mb-4">
          <motion.div
            animate={{ 
              rotate: [0, 5, -5, 0],
              scale: [1, 1.1, 1]
            }}
            transition={{ 
              duration: 2,
              repeat: Infinity,
              repeatDelay: 3
            }}
            className="trophy-glow"
          >
            <Trophy size={48} className="text-wc-gold" />
          </motion.div>
        </div>
        
        <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold tracking-wider">
          <span className="bg-gradient-to-r from-wc-gold via-yellow-300 to-wc-gold bg-clip-text text-transparent">
            FIFA WORLD CUP 2026
          </span>
        </h1>
        
        <p className="mt-4 text-lg md:text-xl text-white/60 font-light tracking-wide">
          Probabilistic Forecasting System
        </p>
        
        <div className="mt-6 flex items-center justify-center gap-6 text-sm text-white/40">
          <span className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-wc-green animate-pulse" />
            48 Teams
          </span>
          <span className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-wc-teal animate-pulse" />
            12 Groups
          </span>
          <span className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-wc-gold animate-pulse" />
            Monte Carlo Simulation
          </span>
        </div>
      </motion.div>
    </header>
  );
}
