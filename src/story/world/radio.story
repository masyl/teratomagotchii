// The stations of the radio on the desk, as text (docs/VIEWS.md part 10.2). Whether it is on: desk.story. The music itself: src/sound/radio/, whose styles
// have the same names in the same order; scripts/check-core.mjs holds them against each other.
Radio World {
    Jazz is a Station, has Text "smooth jazz".
    Rock is a Station, has Text "rock".
    Bossa is a Station, has Text "bossa nova".
    Funk is a Station, has Text "funk".
    Lofi is a Station, has Text "lo-fi hip hop".
    Radio has Station "jazz".

    // `Toma tunes the Radio.` goes to the next one, `Toma tunes the Radio "funk".` straight to that one: which, the code says in the place of "next".
    Tuning is an Action, has Text "Tune the radio", has Words "tune, change station, next station, turn dial, turn knob",
        has Telling "You turn the knob. The needle slides along.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma tunes the Radio. Toma has Free Hands at least 1. }
        then { Radio has Station "next". }
    Tuned In Silence has Telling "The radio is off: only the needle has moved."
        when { Toma tunes the Radio. Radio is Off. }
    Jazz Tuned In has Telling "Out of the crackle comes a slow saxophone."
        when { Toma tunes the Radio. Radio is On. Radio has Station "jazz". }
    Rock Tuned In has Telling "Out of the crackle come two loud guitars."
        when { Toma tunes the Radio. Radio is On. Radio has Station "rock". }
    Bossa Tuned In has Telling "Out of the crackle comes a soft guitar that sways."
        when { Toma tunes the Radio. Radio is On. Radio has Station "bossa". }
    Funk Tuned In has Telling "Out of the crackle comes a bass that hops."
        when { Toma tunes the Radio. Radio is On. Radio has Station "funk". }
    Lofi Tuned In has Telling "The crackle stays: it belongs to the song, slow and warm."
        when { Toma tunes the Radio. Radio is On. Radio has Station "lofi". }

    Jazz Seen has Telling "It is on: something slow, with a saxophone."
        when { Toma looks at the Radio. Radio is On. Radio has Station "jazz". }
    Rock Seen has Telling "It is on: loud guitars, and a drummer who hits hard."
        when { Toma looks at the Radio. Radio is On. Radio has Station "rock". }
    Bossa Seen has Telling "It is on: a guitar, a flute, a stick on the rim of a drum."
        when { Toma looks at the Radio. Radio is On. Radio has Station "bossa". }
    Funk Seen has Telling "It is on: a bass that hops, and horns that stab."
        when { Toma looks at the Radio. Radio is On. Radio has Station "funk". }
    Lofi Seen has Telling "It is on: a few warm chords, as from a worn tape."
        when { Toma looks at the Radio. Radio is On. Radio has Station "lofi". }
}

Radio World In French {
    Jazz has Text "smooth jazz".
    Rock has Text "rock".
    Bossa has Text "bossa nova".
    Funk has Text "funk".
    Lofi has Text "lo-fi hip hop".
    Tuning has Text "Changer de poste", has Words "changer poste, change poste, poste suivant, syntoniser, syntonise, tourner bouton, tourne bouton",
        has Telling "Tu tournes le bouton. L'aiguille glisse.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Tuned In Silence has Telling "La radio est éteinte : seule l'aiguille a bougé."
    Jazz Tuned In has Telling "De la friture sort un saxophone lent."
    Rock Tuned In has Telling "De la friture sortent deux grosses guitares."
    Bossa Tuned In has Telling "De la friture sort une guitare douce qui se balance."
    Funk Tuned In has Telling "De la friture sort une basse qui sautille."
    Lofi Tuned In has Telling "La friture reste : elle fait partie de la chanson, lente et chaude."
    Jazz Seen has Telling "Elle est allumée : quelque chose de lent, avec un saxophone."
    Rock Seen has Telling "Elle est allumée : de grosses guitares, et un batteur qui cogne."
    Bossa Seen has Telling "Elle est allumée : une guitare, une flûte, une baguette sur le bord du tambour."
    Funk Seen has Telling "Elle est allumée : une basse qui sautille, et des cuivres qui piquent."
    Lofi Seen has Telling "Elle est allumée : quelques accords chauds, comme d'une cassette usée."
}
Radio World In French speaks "fr".
