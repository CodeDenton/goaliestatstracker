package com.creasevision.api.xg;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionOperations;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.ShotEvent;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.repository.ShotEventRepository;

class XgScoringServiceTest {
    private final XgModel model = mock(XgModel.class);
    private final ShotEventRepository shots = mock(ShotEventRepository.class);
    private final GameRepository games = mock(GameRepository.class);
    private final XgScoringService service = new XgScoringService(model, shots, games, TransactionOperations.withoutTransaction());

    @Test
    void scoresStoredShotsInBatchesUntilNoneAreLeft() {
        when(model.name()).thenReturn("xg-v2");
        // EDM (team 22) shoots on PIT, the home team (team 5).
        ShotEvent shot = new ShotEvent();
        shot.setGameId(1L);
        shot.setDefendingTeamId(5);
        shot.setXCoordinate(79);
        shot.setYCoordinate(0);
        Game game = new Game();
        game.setId(1L);
        game.setHomeTeamId(5);
        game.setGameType((short) 2);
        when(shots.findUnscored(eq("xg-v2"), any())).thenReturn(List.of(shot), List.of());
        when(games.findAllById(List.of(1L))).thenReturn(List.of(game));
        when(model.expectedGoals(any())).thenReturn(0.2);

        assertThat(service.scoreUnscoredShots()).isEqualTo(1);

        assertThat(shot.getXg()).isEqualTo(0.2);
        assertThat(shot.getXgModel()).isEqualTo("xg-v2");
        verify(model).expectedGoals(org.mockito.ArgumentMatchers.argThat(XgShot::shooterIsAway));
        verify(shots).saveAll(List.of(shot));
    }

    @Test
    void leavesPlayoffShotsWithoutXgButMarksThemScored() {
        when(model.name()).thenReturn("xg-v2");
        ShotEvent shot = new ShotEvent();
        shot.setDefendingTeamId(5);
        Game playoffGame = new Game();
        playoffGame.setHomeTeamId(5);
        playoffGame.setGameType((short) 3);

        service.score(shot, playoffGame);

        assertThat(shot.getXg()).isNull();
        assertThat(shot.getXgModel()).isEqualTo("xg-v2");
    }
}
