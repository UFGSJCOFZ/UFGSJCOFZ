
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Supabase-Zugangsdaten
const SUPABASE_URL = "https://suzvtvbnmdanakbrizvf.supabase.co";
const SUPABASE_KEY = "sb_publishable_BUnspfWRaIm4AES1zAcqEQ_bVdLPwHV";

// Verbindung herstellen
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);


// Teilnehmerliste laden
async function loadUsers() {
    const accountList = document.getElementById("account-list");

    accountList.textContent = "Teilnehmer werden geladen ...";

    const { data, error } = await supabase.functions.invoke(
        "admin-users",
        {
            body: { action: "list_users" }
        }
    );

    if (error || !data?.success) {
        accountList.textContent = "Fehler beim Laden der Teilnehmer.";
        console.error(error || data?.error);
        return;
    }

    accountList.innerHTML = "";

    if (data.users.length === 0) {
        accountList.textContent = "Noch keine Teilnehmer vorhanden.";
        return;
    }

    data.users.forEach(user => {
        const item = document.createElement("div");
        item.className = "account-item";

        const username = document.createElement("span");
        username.textContent = user.username;

        const status = document.createElement("span");
        status.textContent = user.is_active ? "Aktiv" : "Deaktiviert";

        const manageButton = document.createElement("button");
        manageButton.textContent = "Verwalten";
        manageButton.className = "manage-button";

        const options = document.createElement("div");
        options.className = "account-options";
        options.hidden = true;

        // Menü öffnen und schließen
        manageButton.addEventListener("click", () => {
            options.hidden = !options.hidden;
            manageButton.textContent = options.hidden
                ? "Verwalten"
                : "Schließen";
        });

        // Aktivieren / Deaktivieren
        const activeButton = document.createElement("button");

        activeButton.textContent = user.is_active
            ? "Teilnehmer deaktivieren"
            : "Teilnehmer aktivieren";

        activeButton.addEventListener("click", async () => {
            const newStatus = !user.is_active;

            const confirmed = confirm(
                `Möchtest du "${user.username}" wirklich ${
                    newStatus ? "aktivieren" : "deaktivieren"
                }?`
            );

            if (!confirmed) return;

            activeButton.disabled = true;

            const { data, error } = await supabase.functions.invoke(
                "admin-users",
                {
                    body: {
                        action: "set_active",
                        user_id: user.id,
                        is_active: newStatus
                    }
                }
            );

            if (error || !data?.success) {
                alert(data?.error || "Status konnte nicht geändert werden.");
                activeButton.disabled = false;
                return;
            }

            await loadUsers();
        });

        options.appendChild(activeButton);

        // Passwort zurücksetzen
        const passwordButton = document.createElement("button");
        passwordButton.textContent = "Passwort zurücksetzen";

        passwordButton.addEventListener("click", async () => {
            const newPassword = prompt(
                `Neues Passwort für "${user.username}" eingeben:`
            );

            if (newPassword === null) return;

            if (newPassword.length < 8 || newPassword.length > 72) {
                alert("Das Passwort muss zwischen 8 und 72 Zeichen lang sein.");
                return;
            }

            const { data, error } = await supabase.functions.invoke(
                "admin-users",
                {
                    body: {
                        action: "reset_password",
                        user_id: user.id,
                        password: newPassword
                    }
                }
            );

            if (error || !data?.success) {
                alert(data?.error || "Passwort konnte nicht geändert werden.");
                return;
            }

            alert("Passwort erfolgreich geändert!");
        });

        options.appendChild(passwordButton);

        // Teilnehmer löschen
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Teilnehmer löschen";

        deleteButton.addEventListener("click", async () => {
            const confirmed = confirm(
                `Möchtest du den Teilnehmer "${user.username}" wirklich endgültig löschen?\n\nAlle zugehörigen Bewertungen werden ebenfalls gelöscht!`
            );

            if (!confirmed) return;

            deleteButton.disabled = true;

            const { data, error } = await supabase.functions.invoke(
                "admin-users",
                {
                    body: {
                        action: "delete_user",
                        user_id: user.id
                    }
                }
            );

            if (error || !data?.success) {
                alert(data?.error || "Teilnehmer konnte nicht gelöscht werden.");
                deleteButton.disabled = false;
                return;
            }

            alert("Teilnehmer erfolgreich gelöscht!");

            await loadUsers();
        });

        options.appendChild(deleteButton);

        // Elemente zusammensetzen
        item.appendChild(username);
        item.appendChild(status);
        item.appendChild(manageButton);
        item.appendChild(options);

        accountList.appendChild(item);
    });
}


// Ober- und Unterkategorien laden

async function loadCategories() {
    const categoryList = document.getElementById("category-list");

    const { data: categories, error } = await supabase
        .from("categories")
        .select("id, name")
        .order("id");

    if (error) {
        categoryList.textContent = "Kategorien konnten nicht geladen werden.";
        console.error(error);
        return;
    }

    const { data: subcategories, error: subError } = await supabase
        .from("subcategories")
        .select("id, category_id, name")
        .order("id");

    if (subError) {
        categoryList.textContent = "Unterkategorien konnten nicht geladen werden.";
        console.error(subError);
        return;
    }

    // Durchschnittswerte laden
    const { data: averages, error: averageError } =
        await supabase.rpc("get_rating_averages");

    if (averageError) {
        console.error("Durchschnittswerte:", averageError);
    }

    const categoryAverages = {};
    const subcategoryAverages = {};

    (averages || []).forEach(result => {
        if (result.level === "category") {
            categoryAverages[result.category_id] =
                Number(result.average_rating);
        }

        if (result.level === "subcategory") {
            subcategoryAverages[result.subcategory_id] =
                Number(result.average_rating);
        }
    });

    categoryList.innerHTML = "";

    if (categories.length === 0) {
        categoryList.textContent = "Noch keine Oberkategorien vorhanden.";
        return;
    }

    categories.forEach(category => {
        const card = document.createElement("div");
        card.className = "category-card";

        // Überschrift
        const headingContainer = document.createElement("div");
        headingContainer.className = "category-heading";

        // Auf- und Zuklapp-Button
        const toggleButton = document.createElement("button");
        toggleButton.className = "category-toggle-arrow";
        toggleButton.textContent =
            expandedAdminCategoryIds.has(category.id) ? "▼" : "▶";

        toggleButton.addEventListener("click", () => {
            if (expandedAdminCategoryIds.has(category.id)) {
                expandedAdminCategoryIds.delete(category.id);
            } else {
                expandedAdminCategoryIds.add(category.id);
            }

            subcategoryPanel.hidden =
                !expandedAdminCategoryIds.has(category.id);

            toggleButton.textContent =
                expandedAdminCategoryIds.has(category.id) ? "▼" : "▶";
        });

        const heading = document.createElement("h4");
        heading.textContent = category.name;

        // Durchschnitt der Oberkategorie
        const categoryAverage = document.createElement("strong");
        categoryAverage.className = "admin-category-average";
        categoryAverage.textContent =
            categoryAverages[category.id] !== undefined
                ? `${categoryAverages[category.id].toFixed(2).replace(".", ",")} / 10`
                : "Noch keine Bewertungen";

        // Oberkategorie löschen
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Löschen";
        deleteButton.className = "delete-button";

        deleteButton.addEventListener("click", async () => {
            const confirmed = confirm(
                `Möchtest du die Oberkategorie "${category.name}" wirklich löschen?\n\nAlle dazugehörigen Unterkategorien und Bewertungen werden ebenfalls gelöscht!`
            );

            if (!confirmed) return;

            deleteButton.disabled = true;

            const { error } = await supabase
                .from("categories")
                .delete()
                .eq("id", category.id);

            if (error) {
                alert("Fehler beim Löschen.");
                console.error(error);
                deleteButton.disabled = false;
                return;
            }

            expandedAdminCategoryIds.delete(category.id);
            await loadCategories();
        });

        headingContainer.appendChild(toggleButton);
        headingContainer.appendChild(heading);
        headingContainer.appendChild(categoryAverage);
        headingContainer.appendChild(deleteButton);
        card.appendChild(headingContainer);

        // Aufklappbarer Bereich
        const subcategoryPanel = document.createElement("div");
        subcategoryPanel.hidden =
            !expandedAdminCategoryIds.has(category.id);

        const subcategoryList = document.createElement("div");
        subcategoryList.className = "subcategory-list";

        const matchingSubcategories = subcategories.filter(
            sub => sub.category_id === category.id
        );

        if (matchingSubcategories.length === 0) {
            subcategoryList.textContent = "Noch keine Unterkategorien.";
        } else {
            matchingSubcategories.forEach(sub => {
                const item = document.createElement("div");
                item.className = "subcategory-item";

                const name = document.createElement("span");
                name.textContent = sub.name;

                const subAverage = document.createElement("strong");
                subAverage.className = "admin-subcategory-average";
                subAverage.textContent =
                    subcategoryAverages[sub.id] !== undefined
                        ? `${subcategoryAverages[sub.id].toFixed(2).replace(".", ",")} / 10`
                        : "Noch keine Bewertungen";

                const subDeleteButton = document.createElement("button");
                subDeleteButton.textContent = "Löschen";
                subDeleteButton.className = "delete-button";

                subDeleteButton.addEventListener("click", async () => {
                    const confirmed = confirm(
                        `Möchtest du die Unterkategorie "${sub.name}" wirklich löschen?\n\nAlle dazugehörigen Bewertungen werden ebenfalls gelöscht!`
                    );

                    if (!confirmed) return;

                    subDeleteButton.disabled = true;

                    const { error } = await supabase
                        .from("subcategories")
                        .delete()
                        .eq("id", sub.id);

                    if (error) {
                        alert("Fehler beim Löschen.");
                        console.error(error);
                        subDeleteButton.disabled = false;
                        return;
                    }

                    await loadCategories();
                });

                item.appendChild(name);
                item.appendChild(subAverage);
                item.appendChild(subDeleteButton);

                subcategoryList.appendChild(item);
            });
        }

        subcategoryPanel.appendChild(subcategoryList);

        // Neue Unterkategorie hinzufügen
        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Neue Unterkategorie";

        const addButton = document.createElement("button");
        addButton.textContent = "Hinzufügen";

        const message = document.createElement("p");

        addButton.addEventListener("click", async () => {
            const name = input.value.trim();

            if (!name) {
                message.textContent = "Bitte einen Namen eingeben.";
                return;
            }

            addButton.disabled = true;
            message.textContent = "Wird gespeichert ...";

            const { error } = await supabase
                .from("subcategories")
                .insert({
                    category_id: category.id,
                    name: name
                });

            addButton.disabled = false;

            if (error) {
                message.textContent = error.code === "23505"
                    ? "Diese Unterkategorie existiert bereits."
                    : "Fehler beim Speichern.";

                console.error(error);
                return;
            }

            expandedAdminCategoryIds.add(category.id);
            await loadCategories();
        });

        subcategoryPanel.appendChild(input);
        subcategoryPanel.appendChild(addButton);
        subcategoryPanel.appendChild(message);

        // Unterkategorien von einer anderen Oberkategorie übernehmen
        const copyContainer = document.createElement("div");
        copyContainer.className = "subcategory-copy-container";

        const copyLabel = document.createElement("p");
        copyLabel.textContent = "Unterkategorien von anderer Oberkategorie übernehmen:";

        const categorySelect = document.createElement("select");

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Vorlage auswählen";
        categorySelect.appendChild(placeholder);

        categories
            .filter(otherCategory => otherCategory.id !== category.id)
            .forEach(otherCategory => {
                const option = document.createElement("option");
                option.value = otherCategory.id;
                option.textContent = otherCategory.name;
                categorySelect.appendChild(option);
            });

        const copyButton = document.createElement("button");
        copyButton.textContent = "Unterkategorien übernehmen";
        copyButton.disabled = categories.length <= 1;

        const copyMessage = document.createElement("p");

        copyButton.addEventListener("click", async () => {
            const sourceId = Number(categorySelect.value);

            if (!sourceId) {
                copyMessage.textContent =
                    "Bitte zuerst eine Vorlage auswählen.";
                return;
            }

            const sourceSubcategories = subcategories.filter(
                sub => sub.category_id === sourceId
            );

            if (sourceSubcategories.length === 0) {
                copyMessage.textContent =
                    "Die ausgewählte Oberkategorie hat keine Unterkategorien.";
                return;
            }

            const existingNames = matchingSubcategories.map(
                sub => sub.name.toLowerCase()
            );

            const newSubcategories = sourceSubcategories
                .filter(sub =>
                    !existingNames.includes(sub.name.toLowerCase())
                )
                .map(sub => ({
                    category_id: category.id,
                    name: sub.name
                }));

            if (newSubcategories.length === 0) {
                copyMessage.textContent =
                    "Alle Unterkategorien sind bereits vorhanden.";
                return;
            }

            copyButton.disabled = true;
            copyMessage.textContent = "Unterkategorien werden übernommen ...";

            const { error } = await supabase
                .from("subcategories")
                .insert(newSubcategories);

            copyButton.disabled = false;

            if (error) {
                copyMessage.textContent =
                    "Fehler beim Übernehmen der Unterkategorien.";
                console.error(error);
                return;
            }

            expandedAdminCategoryIds.add(category.id);
            await loadCategories();

            alert(
                `${newSubcategories.length} Unterkategorie(n) erfolgreich übernommen!`
            );
        });

        copyContainer.appendChild(copyLabel);
        copyContainer.appendChild(categorySelect);
        copyContainer.appendChild(copyButton);
        copyContainer.appendChild(copyMessage);

        subcategoryPanel.appendChild(copyContainer);
        card.appendChild(subcategoryPanel);

        categoryList.appendChild(card);
    });
}


// Merkt sich, welche Oberkategorien geöffnet sind
const expandedCategoryIds = new Set();

// Merkt sich, welche Oberkategorien im Admin-Bereich geöffnet sind
const expandedAdminCategoryIds = new Set();


// Teilnehmer: Bewertungsoberfläche laden
async function loadRatings() {
    const ratingList = document.getElementById("rating-list");
    const ratingMessage = document.getElementById("rating-message");

    if (!ratingList.dataset.loaded) {
        ratingList.textContent = "Bewertungen werden geladen ...";
    }
    ratingMessage.textContent = "";

    // Angemeldeten Benutzer laden
    const { data: { user }, error: userError } =
        await supabase.auth.getUser();

    if (userError || !user) {
        ratingList.textContent = "Du bist nicht angemeldet.";
        return;
    }

    // Einstellung für Durchschnittswerte
    const averagePrivacyToggle =
        document.getElementById("hide-averages-until-rated");

    const averageSettingsStatus =
        document.getElementById("average-settings-status");

    const preferenceKey = `hideAveragesUntilRated_${user.id}`;

    const savedPreference = localStorage.getItem(preferenceKey);

    // Standardmäßig aktiviert
    averagePrivacyToggle.checked = savedPreference !== "false";

    // Statusanzeige aktualisieren
    const updateAverageStatus = () => {
        const isEnabled = averagePrivacyToggle.checked;

        averageSettingsStatus.textContent =
            isEnabled ? "Aktiv" : "Inaktiv";

        averageSettingsStatus.style.background =
            isEnabled ? "#e7f7ed" : "#eef1f5";

        averageSettingsStatus.style.color =
            isEnabled ? "#23834b" : "#64748b";
    };

    updateAverageStatus();

    // Einstellung ändern
    averagePrivacyToggle.onchange = async () => {
        localStorage.setItem(
            preferenceKey,
            averagePrivacyToggle.checked ? "true" : "false"
        );

        updateAverageStatus();

        await loadRatings();
    };

    // Kategorien laden
    const { data: categories, error: categoryError } = await supabase
        .from("categories")
        .select("id, name")
        .order("id");

    if (categoryError) {
        ratingList.textContent = "Kategorien konnten nicht geladen werden.";
        console.error(categoryError);
        return;
    }

    // Unterkategorien laden
    const { data: subcategories, error: subError } = await supabase
        .from("subcategories")
        .select("id, category_id, name")
        .order("id");

    if (subError) {
        ratingList.textContent = "Unterkategorien konnten nicht geladen werden.";
        console.error(subError);
        return;
    }

    // Eigene Bewertungen laden
    const { data: ratings, error: ratingError } = await supabase
        .from("ratings")
        .select("subcategory_id, rating")
        .eq("user_id", user.id);

    if (ratingError) {
        ratingList.textContent = "Bewertungen konnten nicht geladen werden.";
        console.error(ratingError);
        return;
    }

    // Durchschnittswerte aller Teilnehmer laden
    const { data: averages, error: averageError } =
        await supabase.rpc("get_rating_averages");

    if (averageError) {
        console.error(averageError);
    }

    const subcategoryAverages = {};
    const categoryAverages = {};

    const ownRatedSubcategoryIds = new Set(
        ratings.map(rating => rating.subcategory_id)
    );

    (averages || []).forEach(result => {
        if (result.level === "subcategory") {
            subcategoryAverages[result.subcategory_id] =
                Number(result.average_rating);
        }

        if (result.level === "category") {
            categoryAverages[result.category_id] =
                Number(result.average_rating);
        }
    });

    ratingList.innerHTML = "";
    ratingList.dataset.loaded = "true";

    if (categories.length === 0) {
        ratingList.textContent = "Es gibt noch keine Kategorien.";
        return;
    }

    categories.forEach(category => {
        const card = document.createElement("div");
        card.className = "category-card";

        // Aufklappbarer Bereich für die Unterkategorien
        const heading = document.createElement("div");
        heading.className = "category-heading";
        heading.style.cursor = "pointer";

        const title = document.createElement("h4");
        title.textContent = category.name;

        // Durchschnitt der Oberkategorie bleibt immer sichtbar
        const categoryAverage = document.createElement("strong");
        categoryAverage.textContent =
            categoryAverages[category.id] !== undefined
                ? `${categoryAverages[category.id].toFixed(2).replace(".", ",")} / 10`
                : "Noch keine Bewertungen";

        const arrow = document.createElement("span");
        arrow.textContent = expandedCategoryIds.has(category.id) ? "▼" : "▶";
        arrow.className = "category-toggle-arrow";

        heading.appendChild(title);
        heading.appendChild(categoryAverage);
        heading.appendChild(arrow);

        card.appendChild(heading);

        // Container für alle Unterkategorien
        const subcategoryContainer = document.createElement("div");
        subcategoryContainer.className = "subcategory-container";
        subcategoryContainer.hidden = !expandedCategoryIds.has(category.id);

        const matchingSubcategories = subcategories.filter(
            sub => sub.category_id === category.id
        );

        if (matchingSubcategories.length === 0) {
            const empty = document.createElement("p");
            empty.textContent = "Noch keine Unterkategorien vorhanden.";
            subcategoryContainer.appendChild(empty);
        }

        matchingSubcategories.forEach(sub => {
            const item = document.createElement("div");
            item.className = "rating-row";

            const name = document.createElement("span");
            name.className = "rating-name";
            name.textContent = sub.name;

            const input = document.createElement("input");
            input.type = "number";
            input.min = "1";
            input.max = "10";
            input.step = "0.01";
            input.placeholder = "1–10";
            input.className = "rating-input";

            const existingRating = ratings.find(
                rating => rating.subcategory_id === sub.id
            );

            if (existingRating) {
                input.value = existingRating.rating;
            }

            // Durchschnitt neben der Eingabe anzeigen
            const average = document.createElement("span");
            average.className = "rating-average";

            const showThisAverage =
                !averagePrivacyToggle.checked ||
                ownRatedSubcategoryIds.has(sub.id);

            average.textContent = showThisAverage
                ? (
                    subcategoryAverages[sub.id] !== undefined
                        ? `Ø ${subcategoryAverages[sub.id].toFixed(2).replace(".", ",")}`
                        : "Noch keine Bewertungen"
                )
                : "Ø Noch ausgeblendet";

            input.addEventListener("change", async () => {
                const enteredValue = input.value.trim();

                input.disabled = true;
                ratingMessage.textContent = "Wird gespeichert ...";

                // Wenn das Feld geleert wurde: Bewertung löschen
                if (enteredValue === "") {
                    const { error } = await supabase
                        .from("ratings")
                        .delete()
                        .eq("user_id", user.id)
                        .eq("subcategory_id", sub.id);

                    input.disabled = false;

                    if (error) {
                        ratingMessage.textContent =
                            "Die Bewertung konnte nicht gelöscht werden.";
                        console.error(error);
                        return;
                    }

                    await loadRatings();
                    await loadTierlist();
                    ratingMessage.textContent = "Bewertung gelöscht.";
                    return;
                }

                const value = Number(enteredValue.replace(",", "."));

                if (
                    !Number.isFinite(value) ||
                    value < 1 ||
                    value > 10
                ) {
                    input.disabled = false;
                    ratingMessage.textContent =
                        "Bitte gib eine Zahl zwischen 1 und 10 ein.";
                    return;
                }

                // Bewertung speichern oder aktualisieren
                const { error } = await supabase
                    .from("ratings")
                    .upsert(
                        {
                            user_id: user.id,
                            subcategory_id: sub.id,
                            rating: value
                        },
                        {
                            onConflict: "user_id,subcategory_id"
                        }
                    );

                input.disabled = false;

                if (error) {
                    ratingMessage.textContent =
                        "Fehler beim Speichern der Bewertung.";
                    console.error(error);
                    return;
                }

                await loadRatings();
                ratingMessage.textContent = "Bewertung gespeichert.";
            });

            item.appendChild(name);
            item.appendChild(input);
            item.appendChild(average);

            subcategoryContainer.appendChild(item);
        });

        // Klick auf die Überschrift klappt den Bereich auf oder zu
        heading.addEventListener("click", () => {
            if (expandedCategoryIds.has(category.id)) {
                expandedCategoryIds.delete(category.id);
            } else {
                expandedCategoryIds.add(category.id);
            }

            subcategoryContainer.hidden =
                !expandedCategoryIds.has(category.id);

            arrow.textContent =
                expandedCategoryIds.has(category.id) ? "▼" : "▶";
        });

        card.appendChild(subcategoryContainer);
        ratingList.appendChild(card);
    });

    if (averageError) {
        ratingMessage.textContent =
            "Bewertungen geladen, aber Durchschnittswerte konnten nicht geladen werden.";
    }
}


// Neue Oberkategorie hinzufügen
const addCategoryButton = document.getElementById("add-category-button");

addCategoryButton.addEventListener("click", async () => {
    const input = document.getElementById("new-category-name");
    const message = document.getElementById("category-message");

    const categoryName = input.value.trim();

    if (!categoryName) {
        message.textContent = "Bitte gib einen Namen ein.";
        return;
    }

    message.textContent = "Wird gespeichert ...";

    const { error } = await supabase
        .from("categories")
        .insert({ name: categoryName });

    if (error) {
        if (error.code === "23505") {
            message.textContent = "Diese Oberkategorie gibt es bereits.";
        } else {
            message.textContent = "Fehler beim Speichern.";
            console.error(error);
        }
        return;
    }

    input.value = "";
    message.textContent = "Oberkategorie erfolgreich hinzugefügt!";

    await loadCategories();
});


// Login
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document
        .getElementById("username")
        .value.trim()
        .toLowerCase();

    const password = document
        .getElementById("password")
        .value;

    loginMessage.textContent = "Anmeldung läuft ...";

    // E-Mail-Adresse für Teilnehmer automatisch erzeugen.
    // Admins können weiterhin ihre normale E-Mail-Adresse verwenden.
    const email = username.includes("@")
        ? username
        : `${username}@users.umfragenapp.example.com`;

    const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        loginMessage.textContent = "Benutzername oder Passwort falsch.";
        return;
    }

    // Benutzerprofil überprüfen
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("username, role, is_active")
        .eq("id", data.user.id)
        .single();

    if (profileError || !profile || !profile.is_active) {
        await supabase.auth.signOut();
        loginMessage.textContent = "Dieses Konto ist nicht verfügbar.";
        return;
    }

    // Login-Bereich ausblenden
    document.querySelector(".login-container").hidden = true;

    // Dashboard anzeigen
    document.getElementById("dashboard").hidden = false;

    // Begrüßung anzeigen
    document.getElementById("welcome-message").textContent =
        `Willkommen, ${profile.username}!`;
    document.getElementById("dashboard-subtitle").textContent =
    profile.role === "admin"
        ? "Verwaltungsübersicht"
        : "Teilnehmerbereich";

    // Passenden Bereich anzeigen
    if (profile.role === "admin") {
        document.getElementById("admin-dashboard").hidden = false;
        await loadCategories();
        await loadUsers();
        await loadTierlist();
    } else {
        document.getElementById("user-dashboard").hidden = false;
        await loadRatings();
        await loadTierlist();
    }
});

// Neuen Teilnehmer erstellen
document.getElementById("create-user-button")
    .addEventListener("click", async () => {

        const usernameInput = document.getElementById("new-username");
        const passwordInput = document.getElementById("new-password");
        const message = document.getElementById("account-message");

        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        if (!username || !password) {
            message.textContent = "Bitte beide Felder ausfüllen.";
            return;
        }

        message.textContent = "Konto wird erstellt ...";

        const { data, error } = await supabase.functions.invoke(
            "admin-users",
            {
                body: {
                    action: "create_user",
                    username: username,
                    password: password
                }
            }
        );

        if (error || !data?.success) {
            message.textContent =
                data?.error || "Fehler beim Erstellen des Kontos.";
            return;
        }

        message.textContent = "Teilnehmer erfolgreich erstellt!";

        usernameInput.value = "";
        passwordInput.value = "";

        await loadUsers();
    });

// Abmelden
const logoutButton = document.getElementById("logout-button");

logoutButton.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
        alert("Abmelden fehlgeschlagen.");
        return;
    }

    window.location.reload();
});


// Passwort ändern: Formular öffnen und schließen
const changePasswordButton = document.getElementById("change-password-button");
const cancelPasswordButton = document.getElementById("cancel-password-button");
const passwordSection = document.getElementById("password-section");
const passwordForm = document.getElementById("password-form");
const passwordMessage = document.getElementById("password-message");

changePasswordButton.addEventListener("click", () => {
    passwordSection.hidden = !passwordSection.hidden;
    passwordMessage.textContent = "";
});

cancelPasswordButton.addEventListener("click", () => {
    passwordSection.hidden = true;
    passwordForm.reset();
    passwordMessage.textContent = "";
});

// Passwortänderung verarbeiten
passwordForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const oldPassword = document.getElementById("old-password").value;
    const newPassword = document.getElementById("new-password").value;
    const repeatPassword = document.getElementById("repeat-password").value;

    passwordMessage.textContent = "";

    // Neues Passwort überprüfen
    if (newPassword.length < 8) {
        passwordMessage.textContent =
            "Das neue Passwort muss mindestens 8 Zeichen lang sein.";
        return;
    }

    if (newPassword !== repeatPassword) {
        passwordMessage.textContent =
            "Die beiden neuen Passwörter stimmen nicht überein.";
        return;
    }

    passwordMessage.textContent = "Altes Passwort wird überprüft ...";

    // Aktuell angemeldeten Benutzer abrufen
    const { data: { user }, error: userError } =
        await supabase.auth.getUser();

    if (userError || !user || !user.email) {
        passwordMessage.textContent =
            "Dein Benutzerkonto konnte nicht gefunden werden.";
        return;
    }

    // Altes Passwort durch erneute Anmeldung überprüfen
    const { error: loginError } =
        await supabase.auth.signInWithPassword({
            email: user.email,
            password: oldPassword
        });

    if (loginError) {
        passwordMessage.textContent =
            "Das alte Passwort ist nicht richtig.";
        return;
    }

    // Neues Passwort speichern
    const { error: updateError } =
        await supabase.auth.updateUser({
            password: newPassword
        });

    if (updateError) {
        passwordMessage.textContent =
            "Das neue Passwort konnte nicht gespeichert werden.";
        console.error(updateError);
        return;
    }

    passwordMessage.textContent =
        "Dein Passwort wurde erfolgreich geändert!";

    passwordForm.reset();
});

// Werte aktualisieren
const refreshButton = document.getElementById("refresh-button");

refreshButton.addEventListener("click", async () => {
    refreshButton.disabled = true;
    refreshButton.textContent = "Wird aktualisiert ...";

    try {
        const adminDashboard = document.getElementById("admin-dashboard");

        if (!adminDashboard.hidden) {
            await loadCategories();
            await loadUsers();
            await loadTierlist();
        } else {
            await loadRatings();
        }

        refreshButton.textContent = "✓ Aktualisiert";

    } catch (error) {
        console.error("Fehler beim Aktualisieren:", error);
        refreshButton.textContent = "Fehler beim Aktualisieren";
    }

    setTimeout(() => {
        refreshButton.disabled = false;
        refreshButton.textContent = "↻ Werte aktualisieren";
    }, 1500);
});

//Tierliste laden
async function loadTierlist() {
    const tierlistList = document.getElementById("tierlist-list");

    tierlistList.textContent = "Rangliste wird geladen ...";

    const { data, error } = await supabase.rpc("get_rating_averages");

    if (error) {
        console.error("Fehler beim Laden der Rangliste:", error);
        tierlistList.textContent = "Die Rangliste konnte nicht geladen werden.";
        return;
    }

    const categories = data
        .filter(item => item.level === "category")
        .sort((a, b) => Number(b.average_rating) - Number(a.average_rating));

    tierlistList.replaceChildren();

    if (categories.length === 0) {
        tierlistList.textContent = "Es gibt noch keine Bewertungen.";
        return;
    }

    function createEntry(category, index) {
        const entry = document.createElement("div");
        entry.className = "tierlist-entry";

        if (index < 3) {
            entry.classList.add(`tierlist-top-${index + 1}`);
        }

        const rank = document.createElement("strong");
        const medals = ["🥇", "🥈", "🥉"];

        rank.textContent = index < 3
            ? medals[index] + ` Platz ${index + 1}`
            : `Platz ${index + 1}`;

        const name = document.createElement("span");
        name.textContent = category.category_name;

        const rating = document.createElement("strong");
        rating.textContent =
            Number(category.average_rating).toLocaleString("de-DE", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

        entry.append(rank, name, rating);

        return entry;
    }

    // Top 3 anzeigen
    const topThree = document.createElement("div");
    topThree.className = "tierlist-top";

    categories.slice(0, 3).forEach((category, index) => {
        topThree.appendChild(createEntry(category, index));
    });

    tierlistList.appendChild(topThree);

    // Weitere Plätze vorbereiten
    if (categories.length > 3) {
        const remaining = document.createElement("div");
        remaining.className = "tierlist-remaining";
        remaining.hidden = true;

        categories.slice(3).forEach((category, index) => {
            remaining.appendChild(
                createEntry(category, index + 3)
            );
        });

        const toggleButton = document.createElement("button");
        toggleButton.className = "tierlist-toggle";
        toggleButton.textContent = "⌄ Alle weiteren Plätze anzeigen";

        toggleButton.addEventListener("click", () => {
            remaining.hidden = !remaining.hidden;

            toggleButton.textContent = remaining.hidden
                ? "⌄ Alle weiteren Plätze anzeigen"
                : "⌃ Weitere Plätze ausblenden";
        });

        tierlistList.appendChild(toggleButton);
        tierlistList.appendChild(remaining);
    }
}
