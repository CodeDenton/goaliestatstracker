package com.creasevision.api.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.Goalie;
import com.creasevision.api.model.Season;
import com.creasevision.api.model.ShotEvent;
import com.creasevision.api.model.Team;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.repository.GoalieRepository;
import com.creasevision.api.repository.SeasonRepository;
import com.creasevision.api.repository.ShotEventRepository;
import com.creasevision.api.repository.TeamRepository;
import com.creasevision.api.xg.XgModel;

/** Runs the GSAx query against a real schema: its result types, the goal count and the model filter. */
@SpringBootTest
class GsaxServiceIntegrationTest {
    // A season no other test reads, so the cached result is this test's own.
    private static final String SEASON = "20202021";

    @Autowired GsaxService gsax;
    @Autowired XgModel model;
    @Autowired SeasonRepository seasons;
    @Autowired TeamRepository teams;
    @Autowired GameRepository games;
    @Autowired GoalieRepository goalies;
    @Autowired ShotEventRepository shots;

    @AfterEach
    void cleanUp() {
        shots.deleteAll();
        games.deleteAll();
        goalies.deleteAll();
        teams.deleteAll();
        seasons.deleteById(SEASON);
    }

    @Test
    void addsUpTheCurrentModelsScoredShots() {
        Season season = new Season();
        season.setId(SEASON);
        season.setDisplayName("2020-21");
        season.setStartsOn(LocalDate.of(2020, 10, 1));
        season.setEndsOn(LocalDate.of(2021, 6, 30));
        seasons.save(season);
        Team home = team("PIT");
        Team away = team("EDM");
        Game game = new Game();
        game.setId(2020020001L);
        game.setSeasonId(SEASON);
        game.setGameDate(LocalDate.of(2021, 1, 13));
        game.setGameType((short) 2);
        game.setHomeTeamId(home.getId());
        game.setAwayTeamId(away.getId());
        game.setSourceName("test");
        games.save(game);
        Goalie goalie = new Goalie();
        goalie.setId(8477465L);
        goalie.setFirstName("Tristan");
        goalie.setLastName("Jarry");
        goalies.save(goalie);

        shots.save(shot(1, home, "SAVE", 0.25, model.name()));
        shots.save(shot(2, home, "GOAL", 0.5, model.name()));
        // Left out: a penalty shot the model doesn't score, and a shot an older model scored.
        shots.save(shot(3, home, "GOAL", null, model.name()));
        shots.save(shot(4, home, "GOAL", 0.9, "xgb-old"));

        GsaxService.GoalieGsax line = gsax.season(SEASON).get(8477465L);

        assertThat(line.shots()).isEqualTo(2);
        assertThat(line.goalsAgainst()).isEqualTo(1);
        // One goalie is the whole league, so scaling makes expected equal actual.
        assertThat(line.expectedGoalsAgainst()).isEqualTo(1.0);
        assertThat(line.gsax()).isEqualTo(0.0);
        assertThat(line.games()).singleElement().extracting(GsaxService.GameGsax::gameDate).isEqualTo(LocalDate.of(2021, 1, 13));
    }

    private Team team(String abbreviation) {
        Team team = new Team();
        team.setAbbreviation(abbreviation);
        team.setCommonName(abbreviation);
        return teams.save(team);
    }

    private static ShotEvent shot(int eventId, Team defending, String outcome, Double xg, String xgModel) {
        ShotEvent shot = new ShotEvent();
        shot.setGameId(2020020001L);
        shot.setSeasonId(SEASON);
        shot.setNhlEventId(eventId);
        shot.setGoalieId(8477465L);
        shot.setDefendingTeamId(defending.getId());
        shot.setXCoordinate(80);
        shot.setYCoordinate(0);
        shot.setOutcome(outcome);
        shot.setXg(xg);
        shot.setXgModel(xgModel);
        shot.setSourceName("test");
        shot.setSourceUpdatedAt(OffsetDateTime.now());
        return shot;
    }
}
