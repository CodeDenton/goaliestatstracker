package com.creasevision.api.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.Goalie;
import com.creasevision.api.model.Season;
import com.creasevision.api.model.ShotEvent;
import com.creasevision.api.model.Team;

/** Writes through the real schema: every ShotEvent field must land in its column, and empty ones as null. */
@SpringBootTest
class ShotEventBatchWriterTest {
    private static final String SEASON = "20192020";
    private static final long GAME = 2019020001L;

    @Autowired ShotEventBatchWriter writer;
    @Autowired ShotEventRepository shots;
    @Autowired SeasonRepository seasons;
    @Autowired TeamRepository teams;
    @Autowired GameRepository games;
    @Autowired GoalieRepository goalies;

    @AfterEach
    void cleanUp() {
        shots.deleteAll();
        games.deleteAll();
        goalies.deleteAll();
        teams.deleteAll();
        seasons.deleteById(SEASON);
    }

    @Test
    void storesEveryFieldOfEveryShot() {
        Season season = new Season();
        season.setId(SEASON);
        season.setDisplayName("2019-20");
        season.setStartsOn(LocalDate.of(2019, 10, 1));
        season.setEndsOn(LocalDate.of(2020, 6, 30));
        seasons.save(season);
        Team home = team("PIT");
        Team away = team("EDM");
        Game game = new Game();
        game.setId(GAME);
        game.setSeasonId(SEASON);
        game.setGameDate(LocalDate.of(2019, 10, 3));
        game.setHomeTeamId(home.getId());
        game.setAwayTeamId(away.getId());
        game.setSourceName("test");
        games.save(game);
        Goalie goalie = new Goalie();
        goalie.setId(8477465L);
        goalies.save(goalie);

        ShotEvent full = shot(1, home.getId());
        full.setAttackedNetX(89);
        full.setShooterName("Connor McDavid");
        full.setShotType("wrist");
        full.setPeriod(2);
        full.setTimeInPeriod("05:15");
        full.setShooterId(8478402L);
        full.setSituationCode("1551");
        full.setPreviousEventType("shot-on-goal");
        full.setPreviousEventSameTeam(true);
        full.setPreviousXCoordinate(70);
        full.setPreviousYCoordinate(-3);
        full.setSecondsSincePrevious(2);
        full.setXg(0.21);
        full.setXgModel("xgb-test");
        // Every optional field left empty must store as null, not fail.
        ShotEvent bare = shot(2, home.getId());

        writer.insertAll(List.of(full, bare));

        List<ShotEvent> stored = shots.findByGameIdOrderByNhlEventIdAsc(GAME);
        assertThat(stored).hasSize(2);
        assertThat(stored.getFirst()).usingRecursiveComparison()
                .ignoringFields("id", "sourceUpdatedAt").isEqualTo(full);
        assertThat(stored.get(1)).usingRecursiveComparison()
                .ignoringFields("id", "sourceUpdatedAt").isEqualTo(bare);
    }

    private Team team(String abbreviation) {
        Team team = new Team();
        team.setAbbreviation(abbreviation);
        team.setCommonName(abbreviation);
        return teams.save(team);
    }

    private static ShotEvent shot(int eventId, Integer team) {
        ShotEvent shot = new ShotEvent();
        shot.setGameId(GAME);
        shot.setSeasonId(SEASON);
        shot.setNhlEventId(eventId);
        shot.setGoalieId(8477465L);
        shot.setDefendingTeamId(team);
        shot.setXCoordinate(80);
        shot.setYCoordinate(4);
        shot.setOutcome("SAVE");
        shot.setSourceName("NHL API");
        shot.setSourceUpdatedAt(OffsetDateTime.now());
        return shot;
    }
}
