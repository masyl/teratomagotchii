// What hangs on the walls and stands about, as text alone (docs/VIEWS.md part 10): the calendar over the desk, and what is only there to be looked at.
// What day it is and which one is circled, the code says with it, in the player's language: Today, Circled Day, Circled Word (docs/STORY.md rule 20).
Walls World {
    Calendar is at the Desk,
        has Text "the calendar",
        has Words "wall calendar, date, day, month",
        has Description "A calendar from the drugstore, with a smiling molar on it. The days that are over are crossed out.",
        has Refusal "The calendar stays on its nail."
    // On the wall over the desk: not among what lies on it.
    Calendar belongs at Desk Wall.
    Desk Wall is a Mark of the Desk.

    Calendar Seen tells of Today, has Telling "Today is …."
        when { Toma looks at the Calendar. }
    Calendar Seen Today tells of Circled Word, has Telling "The day is circled. Beside it, in pen: “…”."
        when { Toma looks at the Calendar. Today is Circled. }
    Calendar Seen Ahead tells of Circled Day, has Telling "The next day with a circle is …."
        when { Toma looks at the Calendar. Today is not Circled. }
    Calendar Seen Beside tells of Circled Word, has Telling "Beside it, in pen: “…”."
        when { Toma looks at the Calendar. Today is not Circled. }

    // Turned to another day: the code does it (docs/VIEWS.md part 10.2), and nothing but the date changes.
    Turning The Calendar has Text "Turn the calendar to …",
        has Words "turn calendar to, turn calendar, set calendar to, set date to, set date, go to date, calendar, turn page",
        has Refusal "Not now. While there is a story, the day is the story's."
    Calendar Turned tells of Today, has Telling "You turn the calendar. It is … now."
        when { Toma turns the Calendar. }
    Calendar Turned Circled tells of Circled Word, has Telling "The day is circled. Beside it, in pen: “…”."
        when { Toma turns the Calendar. Today is Circled. }

    // At no place: they can be looked at from everywhere, as the bulb.
    Pictures has Text "the posters and notes",
        has Words "poster, notes, picture, drawing",
        has Description "A poster of a planet with a ring, a small drawing, and notes in Toma's own hand. The tape gives up one corner at a time.",
        has Refusal "They stay on the wall."
    Bin has Text "the bin",
        has Words "wastebasket, trash",
        has Description "A small bin beside the desk. Crumpled paper, up to the rim.",
        has Refusal "The bin stays where it is."
    Basket has Text "the laundry basket",
        has Words "laundry, clothes, basket",
        has Description "A wicker basket by the wall, with more clothes in it than it was made for.",
        has Refusal "The laundry can wait."
}

Walls World In French {
    Calendar has Text "le calendrier",
        has Words "calendrier mural, date, jour, mois",
        has Description "Un calendrier de la pharmacie, avec une molaire souriante. Les jours passés sont barrés.",
        has Refusal "Le calendrier reste sur son clou."
    Calendar Seen has Telling "Aujourd'hui, c'est le …."
    Calendar Seen Today has Telling "Ce jour-là est encerclé. À côté, au stylo : « … »."
    Calendar Seen Ahead has Telling "Le prochain jour encerclé est le …."
    Turning The Calendar has Text "Mettre le calendrier au …",
        has Words "mettre calendrier au, mets calendrier au, mets calendrier, tourner calendrier, tourne calendrier, mettre date au, calendrier, tourner page, tourne page",
        has Refusal "Pas maintenant. Tant qu'il y a une histoire, le jour est le sien."
    Calendar Turned has Telling "Tu tournes le calendrier. C'est maintenant le …."
    Calendar Turned Circled has Telling "Ce jour-là est encerclé. À côté, au stylo : « … »."
    Pictures has Text "les affiches et les notes",
        has Words "affiche, notes, image, dessin",
        has Description "Une affiche avec une planète à anneau, un petit dessin et des notes de la main de Toma. Le ruban adhésif lâche un coin à la fois.",
        has Refusal "Ça reste au mur."
    Bin has Text "la corbeille",
        has Words "corbeille à papier, poubelle",
        has Description "Une petite corbeille à côté du bureau, pleine de papier chiffonné jusqu'au bord.",
        has Refusal "La corbeille reste où elle est."
    Basket has Text "le panier à linge",
        has Words "linge, vêtements, panier",
        has Description "Un panier en osier contre le mur, avec plus de vêtements qu'il ne peut en contenir.",
        has Refusal "Le linge peut attendre."
    Calendar Seen Beside has Telling "À côté, au stylo : « … »."
}
Walls World In French speaks "fr".
