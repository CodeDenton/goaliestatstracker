package com.creasevision.api.ingestion;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionOperations;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.GoalieGameStats;
import com.creasevision.api.model.ShotZoneAggregate;
import com.creasevision.api.model.ShotEvent;
import com.creasevision.api.model.ShotZone;
import com.creasevision.api.model.Team;
import com.creasevision.api.model.Season;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.repository.SeasonRepository;
import com.creasevision.api.repository.GoalieGameStatsRepository;
import com.creasevision.api.repository.TeamRepository;
import com.creasevision.api.repository.ShotZoneAggregateRepository;
import com.creasevision.api.repository.ShotEventBatchWriter;
import com.creasevision.api.repository.ShotEventRepository;
import com.creasevision.api.xg.XgScoringService;
import java.time.OffsetDateTime;

@Service
public class GameImportService {
    private final NhlGoalieClient nhl; private final GameRepository games; private final SeasonRepository seasons; private final TeamRepository teams; private final GoalieGameStatsRepository goalieStats; private final GoalieProfileStore profiles; private final ShotZoneAggregateRepository zones; private final ShotEventRepository shotEvents; private final ShotEventBatchWriter shotWriter; private final XgScoringService xg; private final TransactionOperations transactions;
    public GameImportService(NhlGoalieClient nhl, GameRepository games, SeasonRepository seasons, TeamRepository teams, GoalieGameStatsRepository goalieStats, GoalieProfileStore profiles, ShotZoneAggregateRepository zones, ShotEventRepository shotEvents, ShotEventBatchWriter shotWriter, XgScoringService xg, TransactionOperations transactions) { this.nhl=nhl; this.games=games; this.seasons=seasons; this.teams=teams; this.goalieStats=goalieStats; this.profiles=profiles; this.zones=zones; this.shotEvents=shotEvents; this.shotWriter=shotWriter; this.xg=xg; this.transactions=transactions; }
    // Fetch outside the transaction so slow NHL responses never hold a database connection;
    // then write everything, including the game's completion marker, in one transaction.
    public int importGame(long gameId) {
        List<NhlGoalieGameRow> rows=nhl.fetchGoalieGameRows(gameId); if(rows.isEmpty()) return 0;
        List<NhlShotEventRow> shots=nhl.fetchShotEvents(gameId);
        return transactions.execute(status -> write(gameId, rows, shots));
    }
    private int write(long gameId, List<NhlGoalieGameRow> rows, List<NhlShotEventRow> shots) {
        // Look each team up once per game, not once per goalie line, zone row and shot.
        Map<String,Team> gameTeams=new HashMap<>(); Function<String,Team> teamFor=abbreviation->gameTeams.computeIfAbsent(abbreviation,this::team);
        NhlGoalieGameRow first=rows.getFirst(); season(first.seasonId()); Team home=teamFor.apply(first.homeTeam()); Team away=teamFor.apply(first.awayTeam());
        Game game=games.findById(gameId).orElseGet(Game::new); game.setId(gameId); game.setSeasonId(first.seasonId()); game.setGameDate(first.gameDate()); game.setGameType(first.gameType()); game.setHomeTeamId(home.getId()); game.setAwayTeamId(away.getId()); game.setHomeScore(first.homeScore()); game.setAwayScore(first.awayScore()); game.setGameState(first.gameState()); game.setLastPeriodType(first.lastPeriodType()); game.setSourceName("NHL API"); game.setSourceUpdatedAt(OffsetDateTime.now()); games.save(game);
        for(NhlGoalieGameRow row:rows) { com.creasevision.api.model.Goalie goalie=new com.creasevision.api.model.Goalie(); goalie.setId(row.goalieId()); profiles.saveProfile(goalie); Team team=teamFor.apply(row.team()); GoalieGameStats stat=goalieStats.findByGameIdAndGoalieId(gameId,row.goalieId()).orElseGet(GoalieGameStats::new); stat.setGameId(gameId); stat.setGoalieId(row.goalieId()); stat.setTeamId(team.getId()); stat.setIsStarter(row.starter()); stat.setDecision(row.decision()); stat.setTimeOnIceSeconds(row.timeOnIceSeconds()); stat.setShotsAgainst(row.shotsAgainst()); stat.setSaves(row.saves()); stat.setGoalsAgainst(row.goalsAgainst()); stat.setSavePctg(row.savePctg()); stat.setSourceName("NHL API"); goalieStats.save(stat); }
        // Replace the game's zone rows outright: a re-import can move shots between zones, which upserts would leave stale.
        zones.deleteByGameIdAndScope(gameId,"GAME");
        record ZoneKey(long goalieId, String team, String zone) { }
        Map<ZoneKey,int[]> totals=new LinkedHashMap<>();
        for(NhlShotEventRow shot:shots) { int[] count=totals.computeIfAbsent(new ZoneKey(shot.goalieId(),shot.defendingTeam(),ShotZone.classify(shot.xCoordinate(),shot.yCoordinate(),shot.attackedNetX())),k->new int[2]); count[0]++; if(shot.goal())count[1]++; }
        totals.forEach((key,count)->{ int saves=count[0]-count[1]; ShotZoneAggregate zone=new ShotZoneAggregate(); zone.setGoalieId(key.goalieId()); zone.setSeasonId(first.seasonId()); zone.setGameId(gameId); zone.setTeamId(teamFor.apply(key.team()).getId()); zone.setScope("GAME"); zone.setZoneCode(key.zone()); zone.setShotsAgainst(count[0]); zone.setSaves(saves); zone.setGoalsAgainst(count[1]); zone.setSavePctg((double)saves/count[0]); zone.setSourceName("NHL API"); zones.save(zone); });
        // Replace the game's shots too, so plays the NHL removed, or that we no longer store, don't linger.
        shotEvents.deleteByGameId(gameId);
        List<ShotEvent> events=new ArrayList<>();
        for(NhlShotEventRow row:shots) { Team team=teamFor.apply(row.defendingTeam()); ShotEvent event=new ShotEvent(); event.setGameId(gameId); event.setSeasonId(row.seasonId()); event.setNhlEventId(row.eventId()); event.setGoalieId(row.goalieId()); event.setDefendingTeamId(team.getId()); event.setXCoordinate(row.xCoordinate()); event.setYCoordinate(row.yCoordinate()); event.setOutcome(row.goal()?"GOAL":"SAVE"); event.setAttackedNetX(row.attackedNetX()); event.setShooterName(row.shooterName()); event.setShotType(row.shotType()); event.setPeriod(row.period()); event.setTimeInPeriod(row.timeInPeriod()); event.setShooterId(row.shooterId()); event.setSituationCode(row.situationCode()); applyPreviousPlay(event,row.previousPlay()); applyAfterSave(event,row.afterSave()); xg.score(event,game); event.setSourceName("NHL API"); event.setSourceUpdatedAt(OffsetDateTime.now()); events.add(event); }
        // The shots go in one JDBC batch, which bypasses Hibernate: write its pending rows (the game, goalies) first.
        shotEvents.flush();
        shotWriter.insertAll(events);
        return rows.size();
    }
    private void applyAfterSave(ShotEvent event, NhlShotEventRow.AfterSave after) {
        if (after == null) return;
        event.setAfterSave(after.result());
        event.setReboundOnNet(after.reboundOnNet());
        event.setReboundGoal(after.reboundGoal());
    }

    private void applyPreviousPlay(ShotEvent event, NhlShotEventRow.PreviousPlay previous) {
        if (previous == null) return;
        event.setPreviousEventType(previous.type());
        event.setPreviousEventSameTeam(previous.sameTeam());
        event.setPreviousXCoordinate(previous.xCoordinate());
        event.setPreviousYCoordinate(previous.yCoordinate());
        event.setSecondsSincePrevious(previous.secondsBefore());
    }
    private Team team(String abbreviation) { Team team=teams.findByAbbreviation(abbreviation).orElseGet(Team::new); team.setAbbreviation(abbreviation); if(team.getCommonName()==null) team.setCommonName(abbreviation); return teams.save(team); }
    private void season(String id) { if (!seasons.existsById(id)) { int year=Integer.parseInt(id.substring(0,4)); Season season=new Season(); season.setId(id); season.setDisplayName(year+"-"+String.format("%02d",(year+1)%100)); season.setStartsOn(java.time.LocalDate.of(year,10,1)); season.setEndsOn(java.time.LocalDate.of(year+1,6,30)); season.setCurrent(false); seasons.save(season); } }
}
