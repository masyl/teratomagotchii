// Gotchii in Toma's hand, as any thing (docs/VIEWS.md part 6). He is still at the place where he sat: he is held up over it, and what is done to him can be done there too.
Lift World {
    Picking Him Up is an Action, has Text "Pick Gotchii up", has Words "take, pick up, pick … up, lift, hold, grab",
        has Telling "You slide your hand under him and lift. He is heavier than he looks, and warm.",
        has Refusal "You need a free hand for him."
        when { Toma takes Gotchii. Toma does not hold Gotchii. Toma has Free Hands at least 1. }
        then { Toma holds Gotchii. Toma grabs Gotchii. }
    Setting Him Down On The Desk is an Action, has Text "Put Gotchii down on the desk", has Words "put, put down, set down, lay, release, let go of",
        has Telling "You put him down on the desk. He spreads out a little.",
        has Refusal "You do not hold him."
        when { Toma puts Gotchii on the Desk. Toma holds Gotchii. }
        then { Toma does not hold Gotchii. Toma releases Gotchii. Gotchii lands. }
    Setting Him Down On The Bed is an Action, has Text "Put Gotchii down in the hollow of the duvet", has Words "put, put down, set down, lay, release, let go of",
        has Telling "You put him down in the hollow of the duvet. He spreads out a little.",
        has Refusal "You do not hold him."
        when { Toma puts Gotchii on the Bed. Toma holds Gotchii. }
        then { Toma does not hold Gotchii. Toma releases Gotchii. Gotchii lands. }
    Setting Him Down On The Window is an Action, has Text "Put Gotchii down on the windowsill", has Words "put, put down, set down, lay, release, let go of",
        has Telling "You put him down on the windowsill. He spreads out a little.",
        has Refusal "You do not hold him."
        when { Toma puts Gotchii on the Window. Toma holds Gotchii. }
        then { Toma does not hold Gotchii. Toma releases Gotchii. Gotchii lands. }
    Setting Him Down On The Mirror is an Action, has Text "Put Gotchii down on the chest", has Words "put, put down, set down, lay, release, let go of",
        has Telling "You put him down on the chest. He spreads out a little.",
        has Refusal "You do not hold him."
        when { Toma puts Gotchii on the Mirror. Toma holds Gotchii. }
        then { Toma does not hold Gotchii. Toma releases Gotchii. Gotchii lands. }
    Setting Him Down On The Floor is an Action, has Text "Put Gotchii down on the rug", has Words "put, put down, set down, lay, release, let go of",
        has Telling "You put him down on the rug. He spreads out a little.",
        has Refusal "You do not hold him."
        when { Toma puts Gotchii on the Floor. Toma holds Gotchii. }
        then { Toma does not hold Gotchii. Toma releases Gotchii. Gotchii lands. }
    Held Now
        when { Toma holds Gotchii. Gotchii is not Held. }
        then { Gotchii is Held. Gotchii is not on the Pillow. }
    Held No More
        when { Toma does not hold Gotchii. Gotchii is Held. }
        then { Gotchii is not Held. }
    Setting Him On The Pillow is an Action, has Text "Put Gotchii on the pillow", has Words "put, sit, lay",
        has Telling "You set him on the pillow. He sinks in and lets out a long breath.",
        has Refusal "The pillow has to lie there, flat, for that."
        when { Toma puts Gotchii on the Pillow. Toma holds Gotchii. Pillow is not Standing. Toma does not hold the Pillow. }
        then { Toma does not hold Gotchii. Gotchii is on the Pillow. Toma releases Gotchii. Gotchii lands. }
    Seen In The Hand has Telling "He sits in your hand and looks around from up there."
        when { Toma looks at Gotchii. Gotchii is Held. }
}
Lift World In French speaks "fr".
Lift World In French {
    Picking Him Up has Text "Prendre Gotchii dans la main", has Words "prendre, prends, soulever, soulève, tenir, tiens, ramasser, ramasse",
        has Telling "Tu glisses la main sous lui et tu le soulèves. Il est plus lourd qu'il n'en a l'air, et tout chaud.",
        has Refusal "Il te faut une main libre pour lui."
    Setting Him Down On The Desk has Text "Poser Gotchii sur le bureau", has Words "poser, pose, reposer, repose, lâcher, lâche",
        has Telling "Tu le poses sur le bureau. Il s'étale un peu.",
        has Refusal "Tu ne le tiens pas."
    Setting Him Down On The Bed has Text "Poser Gotchii dans le creux de la couette", has Words "poser, pose, reposer, repose, lâcher, lâche",
        has Telling "Tu le poses dans le creux de la couette. Il s'étale un peu.",
        has Refusal "Tu ne le tiens pas."
    Setting Him Down On The Window has Text "Poser Gotchii sur le rebord de la fenêtre", has Words "poser, pose, reposer, repose, lâcher, lâche",
        has Telling "Tu le poses sur le rebord de la fenêtre. Il s'étale un peu.",
        has Refusal "Tu ne le tiens pas."
    Setting Him Down On The Mirror has Text "Poser Gotchii sur le coffre", has Words "poser, pose, reposer, repose, lâcher, lâche",
        has Telling "Tu le poses sur le coffre. Il s'étale un peu.",
        has Refusal "Tu ne le tiens pas."
    Setting Him Down On The Floor has Text "Poser Gotchii sur le tapis", has Words "poser, pose, reposer, repose, lâcher, lâche",
        has Telling "Tu le poses sur le tapis. Il s'étale un peu.",
        has Refusal "Tu ne le tiens pas."
    Setting Him On The Pillow has Text "Mettre Gotchii sur l'oreiller", has Words "mettre, mets, asseoir, assieds, poser, pose",
        has Telling "Tu l'installes sur l'oreiller. Il s'y enfonce avec un long soupir.",
        has Refusal "Il faut que l'oreiller soit posé là, à plat."
    Seen In The Hand has Telling "Il est assis dans ta main et regarde autour de lui, de là-haut."
}
