import aleph from "../../docs/curriculum/aleph-track.json" with { type: "json" };
import bet from "../../docs/curriculum/bet-track.json" with { type: "json" };
import gimel from "../../docs/curriculum/gimel-track.json" with { type: "json" };

export const lessonLimits = Object.freeze({ aleph: aleph.lessons.length, bet: bet.lessons.length, gimel: gimel.lessons.length });
