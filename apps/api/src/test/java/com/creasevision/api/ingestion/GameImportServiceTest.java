package com.creasevision.api.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.support.TransactionOperations;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.GoalieGameStats;
import com.creasevision.api.model.Team;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.repository.SeasonRepository;
import com.creasevision.api.repository.GoalieGameStatsRepository;
import com.creasevision.api.repository.TeamRepository;
import com.creasevision.api.repository.ShotZoneAggregateRepository;
import com.creasevision.api.model.ShotZoneAggregate;
import com.creasevision.api.model.ShotEvent;
import com.creasevision.api.repository.ShotEventRepository;

@ExtendWith(MockitoExtension.class)
class GameImportServiceTest {
    @Mock NhlGoalieClient nhl; @Mock GameRepository games; @Mock SeasonRepository seasons; @Mock TeamRepository teams; @Mock GoalieGameStatsRepository goalieStats; @Mock GoalieProfileStore profiles; @Mock ShotZoneAggregateRepository zones; @Mock ShotEventRepository shotEvents; @Mock com.creasevision.api.repository.ShotEventBatchWriter shotWriter; @Mock com.creasevision.api.xg.XgScoringService xg;
    private GameImportService service;

    @BeforeEach void setUp() {
        service=new GameImportService(nhl,games,seasons,teams,goalieStats,profiles,zones,shotEvents,shotWriter,xg,TransactionOperations.withoutTransaction());
        lenient().when(teams.save(any())).thenAnswer(i->{Team team=i.getArgument(0); if(team==null)return null; team.setId(team.getAbbreviation().equals("PIT")?5:22); return team;});
        lenient().when(games.save(any())).thenAnswer(i->i.getArgument(0)); lenient().when(goalieStats.save(any())).thenAnswer(i->i.getArgument(0));
    }

    @Test void writesNothingWhenAnyNhlFetchFails() {
        when(nhl.fetchGoalieGameRows(2025020001L)).thenReturn(List.of(row(8477465L,"PIT","W",25,27)));
        when(nhl.fetchShotEvents(2025020001L)).thenThrow(new IllegalStateException("play-by-play unavailable"));
        assertThatThrownBy(()->service.importGame(2025020001L)).isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(games,goalieStats,profiles,zones,seasons,teams,shotEvents,shotWriter);
    }

    @Test void createsGameAndOneUpsertedStatLinePerGoalie() {
        NhlGoalieGameRow jarry=row(8477465L,"PIT","W",25,27); NhlGoalieGameRow skinner=row(8479973L,"EDM","L",28,31);
        when(nhl.fetchGoalieGameRows(2025020001L)).thenReturn(List.of(jarry,skinner));
        // Jarry defends the net at x=89: two shots from in front of it, and one from the far end of the ice.
        when(nhl.fetchShotEvents(2025020001L)).thenReturn(List.of(
                shot(101,80,4,false), shot(102,76,8,true), shot(103,-80,0,false)));
        when(teams.findByAbbreviation(any())).thenReturn(Optional.empty()); when(games.findById(2025020001L)).thenReturn(Optional.empty());
        when(goalieStats.findByGameIdAndGoalieId(any(),any())).thenReturn(Optional.empty());
        when(zones.save(any())).thenAnswer(i->i.getArgument(0));
        assertThat(service.importGame(2025020001L)).isEqualTo(2);
        org.mockito.ArgumentCaptor<Game> game=org.mockito.ArgumentCaptor.forClass(Game.class); verify(games).save(game.capture());
        assertThat(game.getValue().getSeasonId()).isEqualTo("20252026"); assertThat(game.getValue().getHomeTeamId()).isEqualTo(5); assertThat(game.getValue().getSourceUpdatedAt()).isNotNull();
        org.mockito.ArgumentCaptor<GoalieGameStats> stats=org.mockito.ArgumentCaptor.forClass(GoalieGameStats.class); verify(goalieStats,times(2)).save(stats.capture());
        assertThat(stats.getAllValues()).extracting(GoalieGameStats::getGoalieId).containsExactlyInAnyOrder(8477465L,8479973L);
        assertThat(stats.getAllValues()).extracting(GoalieGameStats::getSaves).containsExactlyInAnyOrder(25,28);
        verify(profiles,times(2)).saveProfile(any());
        org.mockito.ArgumentCaptor<ShotZoneAggregate> zone=org.mockito.ArgumentCaptor.forClass(ShotZoneAggregate.class); verify(zones).deleteByGameIdAndScope(2025020001L,"GAME"); verify(zones,times(2)).save(zone.capture());
        assertThat(zone.getAllValues()).extracting(ShotZoneAggregate::getZoneCode,ShotZoneAggregate::getShotsAgainst,ShotZoneAggregate::getSaves,ShotZoneAggregate::getGoalsAgainst)
                .containsExactlyInAnyOrder(org.assertj.core.groups.Tuple.tuple("INNER_SLOT",2,1,1),org.assertj.core.groups.Tuple.tuple("PERIMETER",1,1,0));
        @SuppressWarnings("unchecked") org.mockito.ArgumentCaptor<List<ShotEvent>> batch=org.mockito.ArgumentCaptor.forClass(List.class);
        // Old shots go first, then Hibernate's pending rows, then every shot in one batch.
        org.mockito.InOrder order=org.mockito.Mockito.inOrder(shotEvents,shotWriter); order.verify(shotEvents).deleteByGameId(2025020001L); order.verify(shotEvents).flush(); order.verify(shotWriter).insertAll(batch.capture());
        List<ShotEvent> events=batch.getValue(); assertThat(events).hasSize(3);
        assertThat(events.getFirst()).extracting(ShotEvent::getNhlEventId,ShotEvent::getXCoordinate,ShotEvent::getYCoordinate,ShotEvent::getOutcome,ShotEvent::getAttackedNetX).containsExactly(101,80,4,"SAVE",89);
        assertThat(events.getFirst()).extracting(ShotEvent::getShooterName,ShotEvent::getShotType,ShotEvent::getPeriod,ShotEvent::getTimeInPeriod).containsExactly("Connor McDavid","wrist",2,"05:15");
        assertThat(events.getFirst()).extracting(ShotEvent::getShooterId,ShotEvent::getSituationCode,ShotEvent::getPreviousEventType,ShotEvent::getPreviousEventSameTeam,ShotEvent::getPreviousXCoordinate,ShotEvent::getPreviousYCoordinate,ShotEvent::getSecondsSincePrevious)
                .containsExactly(8478402L,"1551","shot-on-goal",true,70,-3,2);
        // What each save led to is kept; a goal has none.
        assertThat(events.getFirst()).extracting(ShotEvent::getAfterSave,ShotEvent::getReboundOnNet,ShotEvent::getReboundGoal).containsExactly("FROZEN",false,false);
        // Every stored shot is scored against its game, which tells the scorer which side shot.
        verify(xg,times(3)).score(any(ShotEvent.class),argThat(scored->scored.getHomeTeamId()==5));
        // One lookup per team for the whole game, not one per goalie line, zone row and shot.
        verify(teams,times(2)).findByAbbreviation(any());
        assertThat(game.getValue().getLastPeriodType()).isEqualTo("OT");
    }

    private NhlShotEventRow shot(int eventId,int x,int y,boolean goal) {
        return new NhlShotEventRow(2025020001L,"20252026",eventId,8477465L,"PIT",x,y,goal,89,8478402L,"Connor McDavid","wrist",2,"05:15","1551",
                new NhlShotEventRow.PreviousPlay("shot-on-goal",true,70,-3,2),goal?null:new NhlShotEventRow.AfterSave("FROZEN",false,false));
    }

    private NhlGoalieGameRow row(long goalieId,String team,String decision,int saves,int shots) {
        return new NhlGoalieGameRow(2025020001L,"20252026",LocalDate.of(2025,10,7),(short)2,"PIT","EDM",3,2,"OFF","OT",goalieId,team,true,decision,3600,shots,saves,shots-saves,(double)saves/shots);
    }
}
