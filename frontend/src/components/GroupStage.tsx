import { motion } from 'framer-motion';
import type { SimulationState, TeamStanding } from '../types';
import { getFlag, getColors } from '../utils/countries';

interface GroupStageProps {
  state: SimulationState;
}

export default function GroupStage({ state }: GroupStageProps) {
  const groupLetters = Object.keys(state.groups).sort();

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-display font-bold text-wc-gold">
        Group Stage
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {groupLetters.map((group, index) => (
          <GroupCard
            key={group}
            group={group}
            teams={state.groups[group]}
            standings={state.group_standings[group] || []}
            index={index}
          />
        ))}
      </div>

      {/* Recent Matches */}
      {state.group_matches.length > 0 && (
        <div className="mt-8">
          <h3 className="text-xl font-display font-semibold text-white/80 mb-4">
            Recent Matches
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.group_matches.slice(-6).map((match, index) => (
              <MatchCard key={index} match={match} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface GroupCardProps {
  group: string;
  teams: string[];
  standings: TeamStanding[];
  index: number;
}

function GroupCard({ group, teams, standings, index }: GroupCardProps) {
  const displayTeams = standings.length > 0
    ? standings
    : teams.map(team => ({
        team,
        played: 0,
        points: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goals_for: 0,
        goals_against: 0,
        goal_difference: 0,
      }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="card overflow-hidden"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-lg font-bold text-wc-gold">
          Group {group}
        </h3>
        <span className="text-xs text-white/40">
          {standings.length > 0 ? `${standings[0]?.played || 0} played` : '0 played'}
        </span>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-7 text-xs text-white/40 text-center mb-2 px-2">
        <span className="col-span-3 text-left">Team</span>
        <span>P</span>
        <span>W</span>
        <span>GD</span>
        <span>Pts</span>
      </div>

      <div className="space-y-1">
        {displayTeams.map((standing, idx) => (
          <TeamRow
            key={standing.team}
            standing={standing}
            position={idx + 1}
            qualifies={idx < 2}
            thirdPlace={idx === 2}
          />
        ))}
      </div>
    </motion.div>
  );
}

interface TeamRowProps {
  standing: TeamStanding;
  position: number;
  qualifies: boolean;
  thirdPlace: boolean;
}

function TeamRow({ standing, position, qualifies, thirdPlace }: TeamRowProps) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className={`
        grid grid-cols-7 items-center text-sm py-2 px-2 rounded-lg
        ${qualifies ? 'bg-wc-green/20 border-l-2 border-wc-green' : ''}
        ${thirdPlace ? 'bg-wc-gold/10 border-l-2 border-wc-gold/50' : ''}
        ${!qualifies && !thirdPlace ? 'bg-white/5' : ''}
      `}
    >
      <div className="col-span-3 flex items-center gap-2">
        <span className="text-white/40 text-xs w-4">{position}</span>
        <span className="text-lg">{getFlag(standing.team)}</span>
        <span className="font-medium truncate" title={standing.team}>
          {standing.team.length > 10 ? standing.team.slice(0, 10) + '...' : standing.team}
        </span>
      </div>
      <span className="text-center text-white/60">{standing.played}</span>
      <span className="text-center text-white/60">{standing.won}</span>
      <span className={`text-center ${standing.goal_difference > 0 ? 'text-wc-green' : standing.goal_difference < 0 ? 'text-wc-red' : 'text-white/60'}`}>
        {standing.goal_difference > 0 ? '+' : ''}{standing.goal_difference}
      </span>
      <span className="text-center font-bold text-wc-gold">{standing.points}</span>
    </motion.div>
  );
}

interface MatchCardProps {
  match: {
    home_team: string;
    away_team: string;
    home_score: number | null;
    away_score: number | null;
    group: string | null;
  };
}

function MatchCard({ match }: MatchCardProps) {
  const homeWin = (match.home_score ?? 0) > (match.away_score ?? 0);
  const awayWin = (match.away_score ?? 0) > (match.home_score ?? 0);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="p-3 bg-white/5 rounded-lg border border-white/10"
    >
      {match.group && (
        <div className="text-xs text-white/40 mb-2">Group {match.group}</div>
      )}
      
      <div className="flex items-center justify-between">
        <div className={`flex items-center gap-2 ${homeWin ? 'font-semibold' : 'text-white/70'}`}>
          <span className="text-lg">{getFlag(match.home_team)}</span>
          <span className="truncate max-w-[80px]">{match.home_team}</span>
        </div>
        
        <div className="flex items-center gap-2 px-3 py-1 bg-wc-deep rounded-lg">
          <span className={`text-lg font-bold ${homeWin ? 'text-wc-green' : ''}`}>
            {match.home_score ?? '-'}
          </span>
          <span className="text-white/40">:</span>
          <span className={`text-lg font-bold ${awayWin ? 'text-wc-green' : ''}`}>
            {match.away_score ?? '-'}
          </span>
        </div>
        
        <div className={`flex items-center gap-2 ${awayWin ? 'font-semibold' : 'text-white/70'}`}>
          <span className="truncate max-w-[80px]">{match.away_team}</span>
          <span className="text-lg">{getFlag(match.away_team)}</span>
        </div>
      </div>
    </motion.div>
  );
}
