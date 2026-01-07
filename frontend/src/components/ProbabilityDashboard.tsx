import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Medal, Target, Users, Search, SortAsc, SortDesc } from 'lucide-react';
import type { SimulationResults, TeamProbability } from '../types';
import { getFlag, formatProbability, getProbabilityColor } from '../utils/countries';

interface ProbabilityDashboardProps {
  results: SimulationResults;
}

type SortKey = 'win_tournament' | 'reach_final' | 'reach_semis' | 'reach_quarters' | 'reach_r16' | 'advance_from_group' | 'elo';
type SortDirection = 'asc' | 'desc';

export default function ProbabilityDashboard({ results }: ProbabilityDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('win_tournament');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);

  const filteredAndSorted = useMemo(() => {
    let teams = [...results.probabilities];

    // Filter by search
    if (searchQuery) {
      teams = teams.filter(t =>
        t.team.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Sort
    teams.sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      const diff = sortDirection === 'desc' ? bVal - aVal : aVal - bVal;
      return diff;
    });

    return teams;
  }, [results.probabilities, searchQuery, sortKey, sortDirection]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(d => d === 'desc' ? 'asc' : 'desc');
    } else {
      setSortKey(key);
      setSortDirection('desc');
    }
  };

  // Top performers
  const topContenders = results.probabilities
    .sort((a, b) => b.win_tournament - a.win_tournament)
    .slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Header Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={<Target size={24} />}
          label="Simulations"
          value={results.num_simulations.toLocaleString()}
        />
        <StatCard
          icon={<Users size={24} />}
          label="Teams"
          value={results.probabilities.length.toString()}
        />
        <StatCard
          icon={<Trophy size={24} />}
          label="Top Favorite"
          value={topContenders[0]?.team || '-'}
          subValue={formatProbability(topContenders[0]?.win_tournament || 0)}
        />
        <StatCard
          icon={<Medal size={24} />}
          label="Dark Horse"
          value={results.probabilities.find(t => t.win_tournament > 0.01 && t.elo < 1850)?.team || '-'}
        />
      </div>

      {/* Top Contenders */}
      <div className="card">
        <h3 className="text-xl font-display font-semibold text-wc-gold mb-4">
          🏆 Top Contenders
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {topContenders.map((team, idx) => (
            <TopContenderCard
              key={team.team}
              team={team}
              rank={idx + 1}
              onClick={() => setSelectedTeam(team.team)}
            />
          ))}
        </div>
      </div>

      {/* Full Probability Table */}
      <div className="card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <h3 className="text-xl font-display font-semibold text-wc-gold">
            Full Probability Table
          </h3>

          {/* Search */}
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              placeholder="Search teams..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-10 w-full md:w-64"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left py-3 px-2">#</th>
                <th className="text-left py-3 px-2">Team</th>
                <SortableHeader
                  label="Elo"
                  sortKey="elo"
                  currentSort={sortKey}
                  direction={sortDirection}
                  onClick={() => toggleSort('elo')}
                />
                <SortableHeader
                  label="Win"
                  sortKey="win_tournament"
                  currentSort={sortKey}
                  direction={sortDirection}
                  onClick={() => toggleSort('win_tournament')}
                />
                <SortableHeader
                  label="Final"
                  sortKey="reach_final"
                  currentSort={sortKey}
                  direction={sortDirection}
                  onClick={() => toggleSort('reach_final')}
                />
                <SortableHeader
                  label="Semi"
                  sortKey="reach_semis"
                  currentSort={sortKey}
                  direction={sortDirection}
                  onClick={() => toggleSort('reach_semis')}
                />
                <SortableHeader
                  label="QF"
                  sortKey="reach_quarters"
                  currentSort={sortKey}
                  direction={sortDirection}
                  onClick={() => toggleSort('reach_quarters')}
                />
                <SortableHeader
                  label="R16"
                  sortKey="reach_r16"
                  currentSort={sortKey}
                  direction={sortDirection}
                  onClick={() => toggleSort('reach_r16')}
                />
                <SortableHeader
                  label="Group"
                  sortKey="advance_from_group"
                  currentSort={sortKey}
                  direction={sortDirection}
                  onClick={() => toggleSort('advance_from_group')}
                />
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.map((team, idx) => (
                <motion.tr
                  key={team.team}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: idx * 0.02 }}
                  className="border-b border-white/5 hover:bg-white/5 cursor-pointer"
                  onClick={() => setSelectedTeam(team.team)}
                >
                  <td className="py-3 px-2 text-white/40">{idx + 1}</td>
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{getFlag(team.team)}</span>
                      <span className="font-medium">{team.team}</span>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-white/60">{Math.round(team.elo)}</td>
                  <ProbabilityCell value={team.win_tournament} highlight />
                  <ProbabilityCell value={team.reach_final} />
                  <ProbabilityCell value={team.reach_semis} />
                  <ProbabilityCell value={team.reach_quarters} />
                  <ProbabilityCell value={team.reach_r16} />
                  <ProbabilityCell value={team.advance_from_group} />
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Team Detail Modal */}
      <AnimatePresence>
        {selectedTeam && (
          <TeamDetailModal
            team={results.probabilities.find(t => t.team === selectedTeam)!}
            onClose={() => setSelectedTeam(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ icon, label, value, subValue }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subValue?: string;
}) {
  return (
    <div className="card flex items-center gap-4">
      <div className="p-3 bg-wc-accent rounded-lg text-wc-gold">
        {icon}
      </div>
      <div>
        <div className="text-sm text-white/60">{label}</div>
        <div className="font-display font-bold text-lg">{value}</div>
        {subValue && (
          <div className="text-sm text-wc-gold">{subValue}</div>
        )}
      </div>
    </div>
  );
}

function TopContenderCard({ team, rank, onClick }: {
  team: TeamProbability;
  rank: number;
  onClick: () => void;
}) {
  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="p-4 bg-white/5 rounded-xl border border-white/10 cursor-pointer hover:bg-white/10 transition-colors text-center"
    >
      <div className="text-2xl mb-2">{medals[rank - 1]}</div>
      <div className="text-4xl mb-2">{getFlag(team.team)}</div>
      <div className="font-display font-bold">{team.team}</div>
      <div className="mt-2 text-2xl font-bold text-wc-gold">
        {formatProbability(team.win_tournament)}
      </div>
      <div className="text-xs text-white/40 mt-1">to win</div>
    </motion.div>
  );
}

function SortableHeader({ label, sortKey, currentSort, direction, onClick }: {
  label: string;
  sortKey: SortKey;
  currentSort: SortKey;
  direction: SortDirection;
  onClick: () => void;
}) {
  const isActive = currentSort === sortKey;

  return (
    <th
      className="py-3 px-2 text-center cursor-pointer hover:text-wc-gold transition-colors"
      onClick={onClick}
    >
      <div className="flex items-center justify-center gap-1">
        <span className={isActive ? 'text-wc-gold' : ''}>{label}</span>
        {isActive && (
          direction === 'desc' ? <SortDesc size={14} /> : <SortAsc size={14} />
        )}
      </div>
    </th>
  );
}

function ProbabilityCell({ value, highlight }: { value: number; highlight?: boolean }) {
  const color = getProbabilityColor(value);
  
  return (
    <td className="py-3 px-2 text-center">
      <span
        className={`px-2 py-1 rounded ${highlight ? 'font-bold' : ''}`}
        style={{ backgroundColor: `${color}20`, color }}
      >
        {formatProbability(value)}
      </span>
    </td>
  );
}

function TeamDetailModal({ team, onClose }: {
  team: TeamProbability;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="bg-wc-navy border border-white/20 rounded-2xl p-6 max-w-md w-full shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-center mb-6">
          <span className="text-6xl">{getFlag(team.team)}</span>
          <h3 className="mt-4 text-2xl font-display font-bold">{team.team}</h3>
          <p className="text-white/60">Elo Rating: {Math.round(team.elo)}</p>
        </div>

        <div className="space-y-3">
          <ProbabilityBar label="Win Tournament" value={team.win_tournament} />
          <ProbabilityBar label="Reach Final" value={team.reach_final} />
          <ProbabilityBar label="Reach Semi-Finals" value={team.reach_semis} />
          <ProbabilityBar label="Reach Quarter-Finals" value={team.reach_quarters} />
          <ProbabilityBar label="Reach Round of 16" value={team.reach_r16} />
          <ProbabilityBar label="Advance from Group" value={team.advance_from_group} />
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full btn-secondary"
        >
          Close
        </button>
      </motion.div>
    </motion.div>
  );
}

function ProbabilityBar({ label, value }: { label: string; value: number }) {
  const color = getProbabilityColor(value);

  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-white/60">{label}</span>
        <span className="font-semibold" style={{ color }}>
          {formatProbability(value)}
        </span>
      </div>
      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(value * 100, 100)}%` }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
        />
      </div>
    </div>
  );
}
