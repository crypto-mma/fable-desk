"""One chart: predicted chance against what really happened, one panel per test."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

INK, SOFT, GRID, AXIS = "#191919", "#666666", "#e7e7e7", "#c2c2c2"
BLUE, ORANGE = "#257de0", "#f47230"


def draw(panels, path):
    """panels: list of (title, note, engine buckets, textbook buckets). Only judged buckets are drawn."""
    plt.rcParams.update({"font.family": ["Helvetica Neue", "Arial", "DejaVu Sans"], "font.size": 10, "svg.hashsalt": "x"})
    fig, axes = plt.subplots(1, len(panels), figsize=(4.7 * len(panels), 5.7), sharey=True, facecolor="white")
    for ax, (title, note, engine, book) in zip(axes, panels):
        ax.fill_between([0, 100], [-10, 90], [10, 110], color="#f3f3f3", lw=0, zorder=0)
        ax.plot([0, 100], [0, 100], color=AXIS, lw=1, zorder=1)
        engine, book = ([b for b in rows if b["judged"]] for rows in (engine, book))
        for b in engine:
            ax.plot([100 * b["predicted"]] * 2, [100 * v for v in b["range"]], color=BLUE, lw=2, alpha=0.45, solid_capstyle="round", zorder=2)
        ax.plot([100 * b["predicted"] for b in book], [100 * b["real"] for b in book], "D", ms=6, color=ORANGE, mec="white", mew=1, zorder=3, label="Textbook formula")
        ax.plot([100 * b["predicted"] for b in engine], [100 * b["real"] for b in engine], "o", ms=9, color=BLUE, mec="white", mew=1.5, zorder=4, label="Our engine, with 95% range")
        ax.set(xlim=(0, 100), ylim=(0, 100), xlabel="Predicted chance of liquidation (%)")
        ax.set_aspect("equal")
        ax.grid(color=GRID, lw=0.8)
        ax.set_axisbelow(True)
        for s in ("top", "right"):
            ax.spines[s].set_visible(False)
        for s in ("left", "bottom"):
            ax.spines[s].set_color(AXIS)
        ax.tick_params(colors=SOFT, length=0)
        ax.xaxis.label.set_color(SOFT)
        ax.set_title(title, loc="left", color=INK, fontsize=12, fontweight="bold", pad=22)
        ax.text(0, 1.025, note, transform=ax.transAxes, color=SOFT, fontsize=9.5)
        ax.text(80, 82.5, "exactly right", color=SOFT, fontsize=8.5, rotation=45, ha="center", va="bottom", rotation_mode="anchor")
    axes[0].set_ylabel("Really liquidated (%)", color=SOFT)
    axes[0].legend(loc="upper left", frameon=False, fontsize=9.5, labelcolor=INK, borderaxespad=0.8)
    fig.text(0.045, 0.015, "Grey band: within 10 points of the prediction. Each dot is one prediction bucket seen in at least 30 separate weeks. Below the line = we said too much risk.", color=SOFT, fontsize=9)
    fig.tight_layout(rect=(0, 0.04, 1, 1), w_pad=2.5)
    fig.savefig(path, dpi=160, metadata={"Software": None})
    plt.close(fig)
