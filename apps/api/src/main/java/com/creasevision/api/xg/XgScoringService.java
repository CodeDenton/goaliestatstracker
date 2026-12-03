package com.creasevision.api.xg;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionOperations;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.ShotEvent;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.repository.ShotEventRepository;

/** Scores stored shots that the current model has not scored: shots from before xG, or after a new model. */
@Service
public class XgScoringService {
    private static final int BATCH = 1000;

    private final XgModel model;
    private final ShotEventRepository shots;
    private final GameRepository games;
    private final TransactionOperations transactions;

    public XgScoringService(XgModel model, ShotEventRepository shots, GameRepository games, TransactionOperations transactions) {
        this.model = model;
        this.shots = shots;
        this.games = games;
        this.transactions = transactions;
    }

    /** Sets xg and xg_model on one shot. The shooter is the team not defending. */
    public void score(ShotEvent shot, long homeTeamId) {
        shot.setXg(model.expectedGoals(XgShot.of(shot, shot.getDefendingTeamId() == homeTeamId)));
        shot.setXgModel(model.name());
    }

    /** Scores every shot not yet scored by the current model, a batch per transaction. Returns how many. */
    public int scoreUnscoredShots() {
        int scored = 0;
        while (true) {
            Integer count = transactions.execute(status -> scoreBatch());
            if (count == null || count == 0) return scored;
            scored += count;
        }
    }

    private int scoreBatch() {
        List<ShotEvent> batch = shots.findUnscored(model.name(), PageRequest.of(0, BATCH));
        if (batch.isEmpty()) return 0;
        Map<Long, Game> byId = games.findAllById(batch.stream().map(ShotEvent::getGameId).distinct().toList())
                .stream().collect(Collectors.toMap(Game::getId, Function.identity()));
        for (ShotEvent shot : batch) score(shot, byId.get(shot.getGameId()).getHomeTeamId());
        shots.saveAll(batch);
        return batch.size();
    }
}
