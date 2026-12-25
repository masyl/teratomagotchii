// Cut hair that lies about (docs/VIEWS.md part 6): how much of it at which place, 24 at most. Where each tuft lies is the picture's. What is cut in words falls there too: the code says so (src/game/core.js).
Tufts World {
    Sweeping The Desk is an Action, has Text "Sweep the cut hair off the desk", has Words "sweep, wipe, clean, brush",
        has Telling "You sweep it together with the side of your hand, and it is gone.",
        has Refusal "No cut hair lies there, or your hands are full."
        when { Toma sweeps the Desk. Toma is at the Desk. Desk has Tufts more than 0. Toma has Free Hands at least 1. }
        then { Desk has Tufts 0. }
    Tufts Seen On The Desk has Telling "Cut hair lies about."
        when { Toma looks around. Toma is at the Desk. Desk has Tufts more than 0. }
    Sweeping The Bed is an Action, has Text "Sweep the cut hair off the duvet", has Words "sweep, wipe, clean, brush",
        has Telling "You sweep it together with the side of your hand, and it is gone.",
        has Refusal "No cut hair lies there, or your hands are full."
        when { Toma sweeps the Bed. Toma is at the Bed. Bed has Tufts more than 0. Toma has Free Hands at least 1. }
        then { Bed has Tufts 0. }
    Tufts Seen On The Bed has Telling "Cut hair lies about."
        when { Toma looks around. Toma is at the Bed. Bed has Tufts more than 0. }
    Sweeping The Window is an Action, has Text "Sweep the cut hair off the windowsill", has Words "sweep, wipe, clean, brush",
        has Telling "You sweep it together with the side of your hand, and it is gone.",
        has Refusal "No cut hair lies there, or your hands are full."
        when { Toma sweeps the Window. Toma is at the Window. Window has Tufts more than 0. Toma has Free Hands at least 1. }
        then { Window has Tufts 0. }
    Tufts Seen On The Window has Telling "Cut hair lies about."
        when { Toma looks around. Toma is at the Window. Window has Tufts more than 0. }
    Sweeping The Mirror is an Action, has Text "Sweep the cut hair off the chest", has Words "sweep, wipe, clean, brush",
        has Telling "You sweep it together with the side of your hand, and it is gone.",
        has Refusal "No cut hair lies there, or your hands are full."
        when { Toma sweeps the Mirror. Toma is at the Mirror. Mirror has Tufts more than 0. Toma has Free Hands at least 1. }
        then { Mirror has Tufts 0. }
    Tufts Seen On The Mirror has Telling "Cut hair lies about."
        when { Toma looks around. Toma is at the Mirror. Mirror has Tufts more than 0. }
    Sweeping The Floor is an Action, has Text "Sweep the cut hair off the rug", has Words "sweep, wipe, clean, brush",
        has Telling "You sweep it together with the side of your hand, and it is gone.",
        has Refusal "No cut hair lies there, or your hands are full."
        when { Toma sweeps the Floor. Toma is at the Floor. Floor has Tufts more than 0. Toma has Free Hands at least 1. }
        then { Floor has Tufts 0. }
    Tufts Seen On The Floor has Telling "Cut hair lies about."
        when { Toma looks around. Toma is at the Floor. Floor has Tufts more than 0. }
}
Tufts World In French speaks "fr".
Tufts World In French {
    Sweeping The Desk has Text "Balayer les poils coupés du bureau", has Words "balayer, balaie, essuyer, essuie, nettoyer, nettoie",
        has Telling "Tu les ramasses du tranchant de la main, et il n'y en a plus.",
        has Refusal "Il n'y a pas de poils coupés là, ou tes mains sont pleines."
    Tufts Seen On The Desk has Telling "Des poils coupés traînent."
    Sweeping The Bed has Text "Balayer les poils coupés de la couette", has Words "balayer, balaie, essuyer, essuie, nettoyer, nettoie",
        has Telling "Tu les ramasses du tranchant de la main, et il n'y en a plus.",
        has Refusal "Il n'y a pas de poils coupés là, ou tes mains sont pleines."
    Tufts Seen On The Bed has Telling "Des poils coupés traînent."
    Sweeping The Window has Text "Balayer les poils coupés du rebord de la fenêtre", has Words "balayer, balaie, essuyer, essuie, nettoyer, nettoie",
        has Telling "Tu les ramasses du tranchant de la main, et il n'y en a plus.",
        has Refusal "Il n'y a pas de poils coupés là, ou tes mains sont pleines."
    Tufts Seen On The Window has Telling "Des poils coupés traînent."
    Sweeping The Mirror has Text "Balayer les poils coupés du coffre", has Words "balayer, balaie, essuyer, essuie, nettoyer, nettoie",
        has Telling "Tu les ramasses du tranchant de la main, et il n'y en a plus.",
        has Refusal "Il n'y a pas de poils coupés là, ou tes mains sont pleines."
    Tufts Seen On The Mirror has Telling "Des poils coupés traînent."
    Sweeping The Floor has Text "Balayer les poils coupés du tapis", has Words "balayer, balaie, essuyer, essuie, nettoyer, nettoie",
        has Telling "Tu les ramasses du tranchant de la main, et il n'y en a plus.",
        has Refusal "Il n'y a pas de poils coupés là, ou tes mains sont pleines."
    Tufts Seen On The Floor has Telling "Des poils coupés traînent."
}
