package com.creasevision.api.repository;

/** One goalie's scored shots in one game: how many, their summed xG, and how many went in. */
public record GoalieGameXg(Long goalieId, Long gameId, Long shots, Double expectedGoals, Long goals) {
}
