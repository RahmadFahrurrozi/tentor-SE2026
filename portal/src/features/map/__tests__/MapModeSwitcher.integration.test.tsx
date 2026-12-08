// @vitest-environment jsdom
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as matchers from "@testing-library/jest-dom/matchers";
expect.extend(matchers);

import {
  MapModeSwitcher,
  MapVisualizationLegend,
} from "@/features/map/components/MapModeSwitcher";
import { useMapStore } from "@/store/mapStore";

describe("MapModeSwitcher integration test", () => {
  beforeEach(() => {
    cleanup();
    useMapStore.setState({
      mapVisualizationMode: "markers",
      choroplethMetric: "progress",
    });
  });

  it("updates Zustand mapVisualizationMode and displays matching map legend", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <MapModeSwitcher />
        <MapVisualizationLegend />
      </div>,
    );

    expect(
      screen.queryByText(/Kepadatan Spasial \(Heatmap\)/i),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Heatmap/i }));
    expect(useMapStore.getState().mapVisualizationMode).toBe("heatmap");
    expect(
      screen.getByText(/Kepadatan Spasial \(Heatmap\)/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Bubble/i }));
    expect(useMapStore.getState().mapVisualizationMode).toBe("bubble");
    expect(screen.getByText(/Bubble Proporsional SLS/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Choropleth/i }));
    expect(useMapStore.getState().mapVisualizationMode).toBe("choropleth");
    expect(screen.getByText(/Choropleth Poligon SLS/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Adopsi Digital/i }));
    expect(useMapStore.getState().choroplethMetric).toBe("digital");

    await user.click(screen.getByRole("button", { name: /Marker/i }));
    expect(useMapStore.getState().mapVisualizationMode).toBe("markers");
    expect(
      screen.queryByText(/Choropleth Poligon SLS/i),
    ).not.toBeInTheDocument();
  });
});
