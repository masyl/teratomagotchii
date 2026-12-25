// A story for the desk alone: somebody is on the stairs, and Gotchii is not fit to be seen. It can be played in a terminal (docs/TOLD.md part 9).
Visitor {
    Make Him Presentable is a Story,
        has Text "Make him presentable",
        has Ending "He is fed, clean and combed. Whoever it was can come in now."

    Gotchii has Hunger 0.7, has Dirt 0.5, has Tangle 0.5.

    // Two ways into it.
    Steps On The Stairs is a Line,
        has Text "Wait. Is that somebody on the stairs?"
        when { Toma is at the Desk. Make Him Presentable is not Played. }
        then { Toma is Nervous. Make Him Presentable is Begun. Toma says "They can't see you like this. Come on, quick. No, not quick. Properly." }
    You Smell is a Line,
        has Text "Phew. You smell like a wet dog."
        when { Toma is at the Desk. Make Him Presentable is not Played. }
        then { Make Him Presentable is Begun. Toma says "If anybody came in now, I'd die. Let's fix you up." }

    Supper is a Beat of Make Him Presentable,
        has Text "Feed him until he is no longer hungry"
        when { Gotchii is Fed. Gotchii has Hunger less than 0.4. }
        then { Toma says "There. No more drooling." }
    Scrubbed is a Beat of Make Him Presentable,
        has Text "Wash him clean"
        when { Gotchii is Washed. Gotchii has Dirt less than 0.1. }
        then { Toma says "So that's your colour. I'd forgotten." }
    Hair Done is a Beat of Make Him Presentable,
        has Text "Brush the knots out of his hair"
        when { Gotchii is Brushed. Gotchii has Tangle less than 0.1. }

    // While it goes on, one of two things to tell him.
    Hold Still is a Line,
        has Text "Hold still, will you."
        when { Make Him Presentable is Begun. Make Him Presentable is not Resolved. Toma does not feel Kind. Toma does not feel Cross. }
        then { Toma feels Cross. Narrator says "Gotchii holds still. He looks at you with the bigger eye." }
    Nearly There is a Line,
        has Text "Nearly there. You're doing great."
        when { Make Him Presentable is Begun. Make Him Presentable is not Resolved. Toma does not feel Kind. Toma does not feel Cross. }
        then { Toma feels Kind. Narrator says "Gotchii hums, a long low note." }

    Gone By
        when { Make Him Presentable is Resolved. Toma is Nervous. }
        then { Narrator says "The steps go past the door, and down again." Toma says "…They didn't even come in." }
    Good As New
        when { Make Him Presentable is Resolved. Toma is not Nervous. }
        then { Toma says "Look at you. Good as new." }
    Sorry is a Line,
        has Text "Sorry I snapped at you."
        when { Make Him Presentable is Resolved. Toma feels Cross. }
        then { Toma does not feel Cross. Toma feels Kind. Narrator says "Gotchii leans on your hand." }

    // A night without a bite: it is this story that says so, not the clock.
    A Night Goes By
        when { Act ends. }
        then { Gotchii gains Hunger 0.15. }
}

Visitor In French {
    Make Him Presentable has Text "Le rendre présentable",
        has Ending "Il est nourri, propre et coiffé. On peut entrer, maintenant."

    Steps On The Stairs has Text "Attends. Il y a quelqu'un dans l'escalier ?"
        when { Toma is at the Desk. Make Him Presentable is not Played. }
        then { Toma is Nervous. Make Him Presentable is Begun. Toma says "Faut pas qu'on te voie comme ça. Allez, vite. Non, pas vite. Comme il faut." }
    You Smell has Text "Pouah. Tu sens le chien mouillé."
        when { Toma is at the Desk. Make Him Presentable is not Played. }
        then { Make Him Presentable is Begun. Toma says "Si quelqu'un entrait maintenant, je mourrais de honte. On va t'arranger ça." }

    Supper has Text "Le nourrir jusqu'à ce qu'il n'ait plus faim"
        when { Gotchii is Fed. Gotchii has Hunger less than 0.4. }
        then { Toma says "Voilà. Fini de baver." }
    Scrubbed has Text "Le laver pour de bon"
        when { Gotchii is Washed. Gotchii has Dirt less than 0.1. }
        then { Toma says "C'est donc ça, ta couleur. J'avais oublié." }
    Hair Done has Text "Lui brosser les cheveux, sans un nœud".

    Hold Still has Text "Mais tiens-toi tranquille."
        when { Make Him Presentable is Begun. Make Him Presentable is not Resolved. Toma does not feel Kind. Toma does not feel Cross. }
        then { Toma feels Cross. Narrator says "Gotchii ne bouge plus. Il te regarde de son plus gros œil." }
    Nearly There has Text "On y est presque. Tu t'en sors très bien."
        when { Make Him Presentable is Begun. Make Him Presentable is not Resolved. Toma does not feel Kind. Toma does not feel Cross. }
        then { Toma feels Kind. Narrator says "Gotchii fredonne, une longue note grave." }

    Gone By
        when { Make Him Presentable is Resolved. Toma is Nervous. }
        then { Narrator says "Les pas passent devant la porte, et redescendent." Toma says "…Ils sont même pas entrés." }
    Good As New
        when { Make Him Presentable is Resolved. Toma is not Nervous. }
        then { Toma says "Regarde-toi. Comme neuf." }
    Sorry has Text "Pardon de t'avoir parlé sec."
        when { Make Him Presentable is Resolved. Toma feels Cross. }
        then { Toma does not feel Cross. Toma feels Kind. Narrator says "Gotchii s'appuie contre ta main." }
}
Visitor In French speaks "fr".
