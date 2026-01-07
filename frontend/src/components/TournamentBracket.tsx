import { useEffect, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import * as d3 from 'd3';
import type { SimulationState, Match } from '../types';
import { getFlag, getColors } from '../utils/countries';
import { Trophy } from 'lucide-react';

interface TournamentBracketProps {
  state: SimulationState;
  champion: string | null;
}

export default function TournamentBracket({ state, champion }: TournamentBracketProps) {
  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-display font-bold text-wc-gold">
        Knockout Stage
      </h2>

      {/* Champion Display */}
      {champion && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-8"
        >
          <div className="relative">
            <Trophy size={80} className="text-wc-gold trophy-glow" />
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3 }}
              className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-4xl"
            >
              {getFlag(champion)}
            </motion.div>
          </div>
          <h3 className="mt-6 text-3xl font-display font-bold text-wc-gold">
            {champion}
          </h3>
          <p className="text-white/60 mt-2">World Cup 2026 Champion</p>
        </motion.div>
      )}

      {/* Knockout Rounds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left side of bracket */}
        <div className="space-y-6">
          <KnockoutRound
            title="Round of 32 (Left)"
            matches={state.knockout_matches['round_of_32']?.slice(0, 8) || []}
          />
          <KnockoutRound
            title="Round of 16 (Left)"
            matches={state.knockout_matches['round_of_16']?.slice(0, 4) || []}
          />
          <KnockoutRound
            title="Quarter Finals (Left)"
            matches={state.knockout_matches['quarter_finals']?.slice(0, 2) || []}
          />
          <KnockoutRound
            title="Semi Final"
            matches={state.knockout_matches['semi_finals']?.slice(0, 1) || []}
          />
        </div>

        {/* Right side of bracket */}
        <div className="space-y-6">
          <KnockoutRound
            title="Round of 32 (Right)"
            matches={state.knockout_matches['round_of_32']?.slice(8, 16) || []}
          />
          <KnockoutRound
            title="Round of 16 (Right)"
            matches={state.knockout_matches['round_of_16']?.slice(4, 8) || []}
          />
          <KnockoutRound
            title="Quarter Finals (Right)"
            matches={state.knockout_matches['quarter_finals']?.slice(2, 4) || []}
          />
          <KnockoutRound
            title="Semi Final"
            matches={state.knockout_matches['semi_finals']?.slice(1, 2) || []}
          />
        </div>
      </div>

      {/* Final */}
      {state.knockout_matches['final']?.length > 0 && (
        <div className="mt-8">
          <KnockoutRound
            title="🏆 Final"
            matches={state.knockout_matches['final']}
            isFinal
          />
        </div>
      )}

      {/* Finalists */}
      {state.finalists.length > 0 && (
        <div className="mt-8">
          <h3 className="text-xl font-display font-semibold text-white/80 mb-4">
            Finalists
          </h3>
          <div className="flex justify-center gap-8">
            {state.finalists.map((team) => (
              <motion.div
                key={team}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className={`
                  p-6 rounded-xl text-center
                  ${team === champion ? 'bg-wc-gold/20 border-2 border-wc-gold' : 'bg-white/5'}
                `}
              >
                <span className="text-5xl">{getFlag(team)}</span>
                <div className="mt-3 font-display font-bold text-lg">{team}</div>
                {team === champion && (
                  <div className="mt-2 text-wc-gold text-sm font-semibold">
                    🏆 CHAMPION
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Qualified Teams Summary */}
      <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
        <QualifiedList title="Semi Finalists" teams={state.semi_finalists} />
        <QualifiedList title="Quarter Finalists" teams={state.quarter_finalists} />
        <QualifiedList title="Round of 16" teams={state.round_of_16} max={8} />
        <QualifiedList title="Third Place Qualifiers" teams={state.third_place_qualifiers} />
      </div>
    </div>
  );
}

interface KnockoutRoundProps {
  title: string;
  matches: Match[];
  isFinal?: boolean;
}

function KnockoutRound({ title, matches, isFinal }: KnockoutRoundProps) {
  if (matches.length === 0) return null;

  return (
    <div className={`${isFinal ? 'max-w-md mx-auto' : ''}`}>
      <h4 className={`
        font-display font-semibold mb-3
        ${isFinal ? 'text-xl text-wc-gold text-center' : 'text-sm text-white/60'}
      `}>
        {title}
      </h4>
      <div className={`space-y-2 ${isFinal ? '' : 'grid grid-cols-2 gap-2'}`}>
        {matches.map((match, idx) => (
          <KnockoutMatchCard key={idx} match={match} isFinal={isFinal} />
        ))}
      </div>
    </div>
  );
}

interface KnockoutMatchCardProps {
  match: Match;
  isFinal?: boolean;
}

function KnockoutMatchCard({ match, isFinal }: KnockoutMatchCardProps) {
  const homeWin = (match.home_score ?? 0) > (match.away_score ?? 0);
  const awayWin = (match.away_score ?? 0) > (match.home_score ?? 0);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`
        rounded-lg border overflow-hidden
        ${isFinal ? 'bg-wc-gold/10 border-wc-gold/30' : 'bg-white/5 border-white/10'}
      `}
    >
      {/* Home Team */}
      <div className={`
        flex items-center justify-between p-2 border-b border-white/10
        ${homeWin ? 'bg-wc-green/20' : ''}
      `}>
        <div className="flex items-center gap-2">
          <span>{getFlag(match.home_team)}</span>
          <span className={`text-sm ${homeWin ? 'font-semibold' : 'text-white/70'}`}>
            {match.home_team}
          </span>
        </div>
        <span className={`font-bold ${homeWin ? 'text-wc-green' : ''}`}>
          {match.home_score ?? '-'}
        </span>
      </div>

      {/* Away Team */}
      <div className={`
        flex items-center justify-between p-2
        ${awayWin ? 'bg-wc-green/20' : ''}
      `}>
        <div className="flex items-center gap-2">
          <span>{getFlag(match.away_team)}</span>
          <span className={`text-sm ${awayWin ? 'font-semibold' : 'text-white/70'}`}>
            {match.away_team}
          </span>
        </div>
        <span className={`font-bold ${awayWin ? 'text-wc-green' : ''}`}>
          {match.away_score ?? '-'}
        </span>
      </div>
    </motion.div>
  );
}

interface QualifiedListProps {
  title: string;
  teams: string[];
  max?: number;
}

function QualifiedList({ title, teams, max }: QualifiedListProps) {
  const displayTeams = max ? teams.slice(0, max) : teams;
  const remaining = teams.length - displayTeams.length;

  return (
    <div className="card">
      <h4 className="text-sm font-semibold text-white/60 mb-3">{title}</h4>
      <div className="flex flex-wrap gap-1">
        {displayTeams.map((team) => (
          <span
            key={team}
            className="text-lg"
            title={team}
          >
            {getFlag(team)}
          </span>
        ))}
        {remaining > 0 && (
          <span className="text-xs text-white/40 self-center">
            +{remaining} more
          </span>
        )}
      </div>
      <div className="mt-2 text-xs text-white/40">
        {teams.length} teams
      </div>
    </div>
  );
}
