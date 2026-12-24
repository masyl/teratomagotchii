// A first story, from its line to its ending: Toma puts Gotchii to bed. It begins at the desk and ends on the bed.
Bedtime {
    Tuck Him In is a Story,
        has Text "Tuck him in",
        has Ending "He is warm and tucked in."

    Good Night is a Line,
        has Text "Time for bed, you."
        when { Toma is at the Desk. Tuck Him In is not Played. }
        then { Tuck Him In is Begun. Toma says "The lamp first." }

    Lamp Out is a Beat of Tuck Him In,
        has Text "Put the lamp out"
        when { Lamp is Off. }
        then { Toma says "Dark enough. Come on, to bed." Toma is at the Bed. }

    To Bed is a Beat of Tuck Him In,
        has Text "Take him to the bed"
        when { Toma is at the Bed. }
        then { Toma says "The blanket around you, and both ends under your chin." }

    Both Ends is a Beat of Tuck Him In,
        has Text "Tuck the blanket in, left and right"
        when { Toma is at the Bed. Gotchii is Tucked In. }

    Sleep Well
        when { Tuck Him In is Resolved. }
        then { Toma says "There. Sleep well." }

    // What was not done in an act shows after it.
    No Supper
        when { Act ends. Gotchii is not Fed. }
        then { Gotchii gains Hunger 0.2. }
}

Bedtime In French {
    Tuck Him In has Text "Le border",
        has Ending "Il est au chaud, bien bordé."

    Good Night has Text "Allez, au lit, toi."
        when { Toma is at the Desk. Tuck Him In is not Played. }
        then { Tuck Him In is Begun. Toma says "La lampe d'abord." }

    Lamp Out has Text "Éteindre la lampe"
        when { Lamp is Off. }
        then { Toma says "Il fait assez noir. Viens, au lit." Toma is at the Bed. }

    To Bed has Text "L'amener au lit"
        when { Toma is at the Bed. }
        then { Toma says "La couverture autour de toi, et les deux bouts sous ton menton." }

    Both Ends has Text "Border la couverture, à gauche et à droite".

    Sleep Well
        when { Tuck Him In is Resolved. }
        then { Toma says "Voilà. Dors bien." }
}
Bedtime In French speaks "fr".
