package com.creasevision.api.xg;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/** The expected-goals model trained in model/ and exported to xg-model.json: gradient-boosted trees. */
@Component
public class XgModel {
    private static final String RESOURCE = "/xg-model.json";

    private final String name;
    private final double base;
    private final List<Tree> trees;

    public XgModel() throws IOException {
        this(read(new ObjectMapper()));
    }

    XgModel(JsonNode model) {
        List<String> features = new ArrayList<>();
        model.path("features").forEach(feature -> features.add(feature.asText()));
        if (!features.equals(XgFeatures.NAMES)) {
            throw new IllegalStateException("xg-model.json was trained on features " + features
                    + ", but XgFeatures computes " + XgFeatures.NAMES);
        }
        this.name = model.path("name").asText() + "-f" + XgFeatures.VERSION;
        this.base = model.path("base").asDouble();
        this.trees = new ArrayList<>();
        model.path("trees").forEach(tree -> trees.add(Tree.of(tree)));
    }

    /** Stored with each score, so shots scored by older trees or older features can be found and rescored. */
    public String name() {
        return name;
    }

    /** The chance the shot goes in, or null for shots the model leaves out. */
    public Double expectedGoals(XgShot shot) {
        double[] features = XgFeatures.of(shot);
        return features == null ? null : probability(features);
    }

    double probability(double[] features) {
        double margin = base;
        for (Tree tree : trees) margin += tree.leafValue(features);
        return 1 / (1 + Math.exp(-margin));
    }

    private static JsonNode read(ObjectMapper objectMapper) throws IOException {
        try (InputStream in = XgModel.class.getResourceAsStream(RESOURCE)) {
            if (in == null) throw new IllegalStateException(RESOURCE + " is missing from the classpath");
            return objectMapper.readTree(in);
        }
    }

    /** Flat arrays indexed by node; feature -1 marks a leaf. */
    private record Tree(int[] feature, float[] threshold, int[] left, int[] right, double[] value) {
        static Tree of(JsonNode tree) {
            int size = tree.path("feature").size();
            int[] feature = new int[size], left = new int[size], right = new int[size];
            float[] threshold = new float[size];
            double[] value = new double[size];
            for (int i = 0; i < size; i++) {
                feature[i] = tree.path("feature").get(i).asInt();
                threshold[i] = (float) tree.path("threshold").get(i).asDouble();
                left[i] = tree.path("left").get(i).asInt();
                right[i] = tree.path("right").get(i).asInt();
                value[i] = tree.path("value").get(i).asDouble();
            }
            return new Tree(feature, threshold, left, right, value);
        }

        // XGBoost compares 32-bit floats, so the feature is rounded to float before the comparison.
        double leafValue(double[] features) {
            int node = 0;
            while (feature[node] >= 0) {
                node = (float) features[feature[node]] < threshold[node] ? left[node] : right[node];
            }
            return value[node];
        }
    }
}
