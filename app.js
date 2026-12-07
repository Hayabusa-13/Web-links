(function () {
  "use strict";

  var STORAGE_KEY = "weblinks_directory_data";
  var HEADING_LABELS_KEY = "weblinks_heading_labels";
  var HEADING_KEYS = ["header1", "header2", "header3"];
  var DEFAULT_HEADING_LABELS = {
    header1: "Header 1",
    header2: "Header 2",
    header3: "Header 3"
  };

  function loadHeadingLabels() {
    var labels = {
      header1: DEFAULT_HEADING_LABELS.header1,
      header2: DEFAULT_HEADING_LABELS.header2,
      header3: DEFAULT_HEADING_LABELS.header3
    };
    try {
      var raw = localStorage.getItem(HEADING_LABELS_KEY);
      if (!raw) return labels;
      var parsed = JSON.parse(raw);
      HEADING_KEYS.forEach(function (key) {
        if (parsed && typeof parsed[key] === "string" && parsed[key].trim()) {
          labels[key] = parsed[key].trim();
        }
      });
    } catch (e) {
      // Ignore storage errors
    }
    return labels;
  }

  var HEADING_LABELS = loadHeadingLabels();

  function saveHeadingLabels(labels) {
    try {
      localStorage.setItem(HEADING_LABELS_KEY, JSON.stringify(labels));
      HEADING_LABELS = labels;
      return true;
    } catch (e) {
      return false;
    }
  }

  function createEmptyDirectory() {
    return {
      header1: [],
      header2: [],
      header3: []
    };
  }

  function loadDirectory() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyDirectory();
      var parsed = JSON.parse(raw);
      var data = createEmptyDirectory();
      HEADING_KEYS.forEach(function (key) {
        if (parsed && Array.isArray(parsed[key])) {
          data[key] = parsed[key];
        }
      });
      return data;
    } catch (e) {
      return createEmptyDirectory();
    }
  }

  function saveDirectory(data, status) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      if (status) setStatus(status, "Could not save changes to browser storage.", true);
      else window.alert("Could not save changes to browser storage.");
      return false;
    }
  }

  function generateId(prefix) {
    return prefix + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
  }

  function normalizeUrl(rawUrl) {
    var trimmed = rawUrl.trim();
    if (!trimmed) return "";
    if (!/^https?:\/\//i.test(trimmed)) {
      return "https://" + trimmed;
    }
    return trimmed;
  }

  function isValidHttpUrl(value) {
    try {
      var parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (e) {
      return false;
    }
  }

  function setStatus(el, message, isError) {
    if (!el) return;
    el.textContent = message;
    el.className = "form-status " + (isError ? "is-error" : "is-success");
  }

  /* ------------------------------------------------------------------------
     Single-Page App Controller
     ------------------------------------------------------------------------ */
  function initApp() {
    var linksView = document.getElementById("linksView");
    var homeView = document.getElementById("homeView");
    var navHomeBtn = document.getElementById("navHomeBtn");
    var navLinksBtn = document.getElementById("navLinksBtn");
    var viewLinksBtn = document.getElementById("viewLinksBtn");

    // Home view elements
    var addLocationForm = document.getElementById("addLocationForm");
    var addUrlForm = document.getElementById("addUrlForm");
    var locHeadingSelect = document.getElementById("locHeadingSelect");
    var locationNameInput = document.getElementById("locationNameInput");
    var locationFormStatus = document.getElementById("locationFormStatus");

    var urlHeadingSelect = document.getElementById("urlHeadingSelect");
    var urlLocationSelect = document.getElementById("urlLocationSelect");
    var labelInput = document.getElementById("labelInput");
    var urlInput = document.getElementById("urlInput");
    var urlFormStatus = document.getElementById("urlFormStatus");

    var exportBackupBtn = document.getElementById("exportBackupBtn");
    var importBackupInput = document.getElementById("importBackupInput");
    var backupStatus = document.getElementById("backupStatus");

    // Directory view elements
    var grid = document.querySelector(".directory-grid");
    var toggleRenameModeBtn = document.getElementById("toggleRenameModeBtn");
    var renameSelectedBtn = document.getElementById("renameSelectedBtn");
    var cancelRenameModeBtn = document.getElementById("cancelRenameModeBtn");

    var toggleDeleteModeBtn = document.getElementById("toggleDeleteModeBtn");
    var deleteSelectedBtn = document.getElementById("deleteSelectedBtn");
    var cancelDeleteModeBtn = document.getElementById("cancelDeleteModeBtn");

    var renameEditor = document.getElementById("renameEditor");
    var renameInputLabel = document.getElementById("renameInputLabel");
    var renameInput = document.getElementById("renameInput");
    var cancelRenameInputBtn = document.getElementById("cancelRenameInputBtn");
    var renameStatus = document.getElementById("renameStatus");

    var currentMode = "view"; // "view" | "delete" | "rename"
    var activeRenameTarget = null;

    function syncHeadingSelectOptions() {
      [locHeadingSelect, urlHeadingSelect].forEach(function (selectEl) {
        if (!selectEl) return;
        HEADING_KEYS.forEach(function (key) {
          var opt = selectEl.querySelector('option[value="' + key + '"]');
          if (opt) opt.textContent = HEADING_LABELS[key];
        });
      });
    }

    function populateLocationDropdown(headingKey) {
      if (!urlLocationSelect) return;
      var data = loadDirectory();
      var locations = data[headingKey] || [];
      urlLocationSelect.innerHTML = "";

      var defaultOpt = document.createElement("option");
      defaultOpt.value = "";
      defaultOpt.disabled = true;
      defaultOpt.selected = true;

      if (!headingKey) {
        defaultOpt.textContent = "-- Select a Header first --";
        urlLocationSelect.appendChild(defaultOpt);
        urlLocationSelect.disabled = true;
        return;
      }

      if (locations.length === 0) {
        defaultOpt.textContent = "-- No locations yet (add one first) --";
        urlLocationSelect.appendChild(defaultOpt);
        urlLocationSelect.disabled = true;
        return;
      }

      defaultOpt.textContent = "-- Choose a Location --";
      urlLocationSelect.appendChild(defaultOpt);

      locations.forEach(function (loc) {
        var opt = document.createElement("option");
        opt.value = loc.id;
        opt.textContent = loc.name;
        urlLocationSelect.appendChild(opt);
      });

      urlLocationSelect.disabled = false;
    }

    function syncHeadingLabelsInDom() {
      if (!grid) return;
      HEADING_KEYS.forEach(function (key) {
        var labelEl = grid.querySelector('[data-heading-label="' + key + '"]');
        if (labelEl) labelEl.textContent = HEADING_LABELS[key];
        var cb = grid.querySelector('.select-checkbox--heading[data-heading="' + key + '"]');
        if (cb) cb.setAttribute("aria-label", "Select " + HEADING_LABELS[key]);
      });
    }

    function updateActionButtons() {
      if (!grid) return;
      var checkedCount = grid.querySelectorAll(".select-checkbox:checked").length;

      if (deleteSelectedBtn) {
        deleteSelectedBtn.disabled = checkedCount === 0;
        deleteSelectedBtn.textContent =
          checkedCount > 0 ? "Delete Selected (" + checkedCount + ")" : "Delete Selected";
      }

      if (renameSelectedBtn) {
        renameSelectedBtn.disabled = checkedCount !== 1;
      }
    }

    function hideRenameEditor() {
      activeRenameTarget = null;
      if (renameEditor) renameEditor.hidden = true;
      if (renameInput) renameInput.value = "";
      if (renameStatus) {
        renameStatus.textContent = "";
        renameStatus.className = "form-status";
      }
    }

    function setMode(mode) {
      if (!grid) return;
      currentMode = mode;
      grid.classList.toggle("is-delete-mode", mode === "delete");
      grid.classList.toggle("is-rename-mode", mode === "rename");

      if (toggleRenameModeBtn) toggleRenameModeBtn.hidden = mode !== "view";
      if (toggleDeleteModeBtn) toggleDeleteModeBtn.hidden = mode !== "view";

      if (renameSelectedBtn) renameSelectedBtn.hidden = mode !== "rename";
      if (cancelRenameModeBtn) cancelRenameModeBtn.hidden = mode !== "rename";

      if (deleteSelectedBtn) deleteSelectedBtn.hidden = mode !== "delete";
      if (cancelDeleteModeBtn) cancelDeleteModeBtn.hidden = mode !== "delete";

      var checkboxes = grid.querySelectorAll(".select-checkbox");
      checkboxes.forEach(function (cb) {
        cb.checked = false;
      });

      if (mode !== "rename") {
        hideRenameEditor();
      }

      updateActionButtons();
    }

    function handleCheckboxChange(event) {
      var target = event.target;
      if (currentMode === "rename" && target.checked) {
        var all = grid.querySelectorAll(".select-checkbox");
        all.forEach(function (cb) {
          if (cb !== target) cb.checked = false;
        });
      }
      if (currentMode === "rename") {
        hideRenameEditor();
      }
      updateActionButtons();
    }

    function renderDirectory() {
      if (!grid) return;
      var data = loadDirectory();

      HEADING_KEYS.forEach(function (headingKey) {
        var container = grid.querySelector('.subheading-list[data-heading="' + headingKey + '"]');
        if (!container) return;

        container.innerHTML = "";
        var locations = data[headingKey] || [];

        if (locations.length === 0) {
          container.classList.add("is-empty");
          var emptyMsg = document.createElement("p");
          emptyMsg.className = "empty-locations";
          emptyMsg.textContent = "No locations added yet. Open Home to add one.";
          container.appendChild(emptyMsg);
          return;
        }

        container.classList.remove("is-empty");

        locations.forEach(function (loc) {
          var subItem = document.createElement("div");
          subItem.className = "subheading-item";

          var subHeader = document.createElement("div");
          subHeader.className = "subheading-header";

          var locCheckbox = document.createElement("input");
          locCheckbox.type = "checkbox";
          locCheckbox.className = "select-checkbox";
          locCheckbox.setAttribute("aria-label", "Select location " + loc.name);
          locCheckbox.dataset.type = "location";
          locCheckbox.dataset.heading = headingKey;
          locCheckbox.dataset.locationId = loc.id;
          locCheckbox.addEventListener("change", handleCheckboxChange);

          var subTitle = document.createElement("h3");
          subTitle.className = "subheading-title";
          subTitle.textContent = loc.name;

          subHeader.appendChild(locCheckbox);
          subHeader.appendChild(subTitle);
          subItem.appendChild(subHeader);

          if (!loc.urls || loc.urls.length === 0) {
            var emptyUrls = document.createElement("p");
            emptyUrls.className = "empty-urls";
            emptyUrls.textContent = "No URLs added yet.";
            subItem.appendChild(emptyUrls);
          } else {
            var urlList = document.createElement("ul");
            urlList.className = "url-list";

            loc.urls.forEach(function (urlEntry) {
              var li = document.createElement("li");
              li.className = "url-item";

              var urlRow = document.createElement("div");
              urlRow.className = "url-row";

              var urlCheckbox = document.createElement("input");
              urlCheckbox.type = "checkbox";
              urlCheckbox.className = "select-checkbox";
              urlCheckbox.setAttribute("aria-label", "Select link " + urlEntry.label);
              urlCheckbox.dataset.type = "url";
              urlCheckbox.dataset.heading = headingKey;
              urlCheckbox.dataset.locationId = loc.id;
              urlCheckbox.dataset.urlId = urlEntry.id;
              urlCheckbox.addEventListener("change", handleCheckboxChange);

              var link = document.createElement("a");
              link.className = "url-link url-link--saved";
              link.href = urlEntry.url;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              link.textContent = urlEntry.label;

              urlRow.appendChild(urlCheckbox);
              urlRow.appendChild(link);
              li.appendChild(urlRow);
              urlList.appendChild(li);
            });

            subItem.appendChild(urlList);
          }

          container.appendChild(subItem);
        });
      });

      syncHeadingLabelsInDom();
      updateActionButtons();
    }

    function switchView(view) {
      var isHome = view === "home";
      if (homeView) homeView.hidden = !isHome;
      if (linksView) linksView.hidden = isHome;

      if (navHomeBtn) {
        navHomeBtn.classList.toggle("is-active", isHome);
        if (isHome) navHomeBtn.setAttribute("aria-current", "page");
        else navHomeBtn.removeAttribute("aria-current");
      }

      if (navLinksBtn) {
        navLinksBtn.classList.toggle("is-active", !isHome);
        if (!isHome) navLinksBtn.setAttribute("aria-current", "page");
        else navLinksBtn.removeAttribute("aria-current");
      }

      if (isHome) {
        syncHeadingSelectOptions();
        if (urlHeadingSelect && urlHeadingSelect.value) {
          populateLocationDropdown(urlHeadingSelect.value);
        }
      } else {
        renderDirectory();
        setMode("view");
      }
    }

    // View Navigation Listeners
    if (navHomeBtn) {
      navHomeBtn.addEventListener("click", function () {
        switchView("home");
      });
    }

    if (navLinksBtn) {
      navLinksBtn.addEventListener("click", function () {
        switchView("links");
      });
    }

    if (viewLinksBtn) {
      viewLinksBtn.addEventListener("click", function () {
        switchView("links");
      });
    }

    // Home: Option 1 - Add Location
    if (addLocationForm) {
      addLocationForm.addEventListener("submit", function (event) {
        event.preventDefault();

        var heading = locHeadingSelect.value;
        var locationName = locationNameInput.value.trim();

        if (!heading) {
          setStatus(locationFormStatus, "Please select a header.", true);
          locHeadingSelect.focus();
          return;
        }

        if (!locationName) {
          setStatus(locationFormStatus, "Please enter a location name.", true);
          locationNameInput.focus();
          return;
        }

        var data = loadDirectory();
        var exists = data[heading].some(function (loc) {
          return loc.name.toLowerCase() === locationName.toLowerCase();
        });

        if (exists) {
          setStatus(
            locationFormStatus,
            "Location \"" + locationName + "\" already exists under " + HEADING_LABELS[heading] + ".",
            true
          );
          locationNameInput.focus();
          return;
        }

        data[heading].push({
          id: generateId("loc"),
          name: locationName,
          urls: []
        });

        if (!saveDirectory(data, locationFormStatus)) return;
        locationNameInput.value = "";
        setStatus(
          locationFormStatus,
          "Added location \"" + locationName + "\" under " + HEADING_LABELS[heading] + ".",
          false
        );

        if (urlHeadingSelect && urlHeadingSelect.value === heading) {
          populateLocationDropdown(heading);
        }
      });
    }

    // Home: Option 2 - Add URL
    if (urlHeadingSelect) {
      urlHeadingSelect.addEventListener("change", function () {
        populateLocationDropdown(urlHeadingSelect.value);
        if (urlFormStatus) {
          urlFormStatus.textContent = "";
          urlFormStatus.className = "form-status";
        }
      });
    }

    if (addUrlForm) {
      addUrlForm.addEventListener("submit", function (event) {
        event.preventDefault();

        var heading = urlHeadingSelect.value;
        var locationId = urlLocationSelect.value;
        var label = labelInput.value.trim();
        var normalizedUrl = normalizeUrl(urlInput.value);

        if (!heading) {
          setStatus(urlFormStatus, "Please select a header.", true);
          urlHeadingSelect.focus();
          return;
        }

        if (!locationId) {
          setStatus(urlFormStatus, "Please select a location.", true);
          urlLocationSelect.focus();
          return;
        }

        if (!label) {
          setStatus(urlFormStatus, "Please enter a link name.", true);
          labelInput.focus();
          return;
        }

        if (!isValidHttpUrl(normalizedUrl)) {
          setStatus(urlFormStatus, "Please enter a valid URL (e.g., https://example.com).", true);
          urlInput.focus();
          return;
        }

        var data = loadDirectory();
        var targetLocation = data[heading].find(function (loc) {
          return loc.id === locationId;
        });

        if (!targetLocation) {
          setStatus(urlFormStatus, "Selected location was not found. Please re-select.", true);
          populateLocationDropdown(heading);
          return;
        }

        targetLocation.urls.push({
          id: generateId("url"),
          label: label,
          url: normalizedUrl
        });

        if (!saveDirectory(data, urlFormStatus)) return;
        labelInput.value = "";
        urlInput.value = "";
        setStatus(
          urlFormStatus,
          "Added \"" + label + "\" under " + HEADING_LABELS[heading] + " \u2192 " + targetLocation.name + ".",
          false
        );
      });
    }

    // Home: Backup & Restore (Export / Import JSON)
    if (exportBackupBtn) {
      exportBackupBtn.addEventListener("click", function () {
        var payload = {
          labels: loadHeadingLabels(),
          directory: loadDirectory()
        };
        var json = JSON.stringify(payload, null, 2);
        var blob = new Blob([json], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var dateStamp = new Date().toISOString().slice(0, 10);

        var a = document.createElement("a");
        a.href = url;
        a.download = "web-links-backup-" + dateStamp + ".json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        setStatus(backupStatus, "Backup file downloaded.", false);
      });
    }

    if (importBackupInput) {
      importBackupInput.addEventListener("change", function () {
        var file = importBackupInput.files && importBackupInput.files[0];
        if (!file) return;

        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result || ""));
            if (!parsed || typeof parsed !== "object") {
              throw new Error("Invalid backup format.");
            }

            // Support both { labels, directory } and flat { header1/2/3 } backup files
            var incomingDir = parsed.directory && typeof parsed.directory === "object"
              ? parsed.directory
              : parsed;

            var hasValidKey = HEADING_KEYS.some(function (key) {
              return Array.isArray(incomingDir[key]);
            });

            if (!hasValidKey) {
              throw new Error("This file does not contain valid header links.");
            }

            if (parsed.labels && typeof parsed.labels === "object") {
              var nextLabels = loadHeadingLabels();
              HEADING_KEYS.forEach(function (key) {
                if (typeof parsed.labels[key] === "string" && parsed.labels[key].trim()) {
                  nextLabels[key] = parsed.labels[key].trim();
                }
              });
              saveHeadingLabels(nextLabels);
              syncHeadingSelectOptions();
              syncHeadingLabelsInDom();
            }

            var current = loadDirectory();
            var addedLocations = 0;
            var addedUrls = 0;

            HEADING_KEYS.forEach(function (targetKey) {
              var incomingLocs = Array.isArray(incomingDir[targetKey]) ? incomingDir[targetKey] : [];

              incomingLocs.forEach(function (incLoc) {
                if (!incLoc || typeof incLoc.name !== "string" || !incLoc.name.trim()) return;
                var locName = incLoc.name.trim();

                var existingLoc = current[targetKey].find(function (l) {
                  return l.name.toLowerCase() === locName.toLowerCase();
                });

                if (!existingLoc) {
                  existingLoc = {
                    id: generateId("loc"),
                    name: locName,
                    urls: []
                  };
                  current[targetKey].push(existingLoc);
                  addedLocations++;
                }

                var incomingUrls = Array.isArray(incLoc.urls) ? incLoc.urls : [];
                incomingUrls.forEach(function (incUrl) {
                  if (!incUrl || typeof incUrl.url !== "string" || !incUrl.label) return;
                  var normalized = normalizeUrl(incUrl.url);
                  if (!isValidHttpUrl(normalized)) return;

                  var duplicate = existingLoc.urls.some(function (u) {
                    return u.url === normalized && u.label.toLowerCase() === incUrl.label.trim().toLowerCase();
                  });

                  if (!duplicate) {
                    existingLoc.urls.push({
                      id: generateId("url"),
                      label: incUrl.label.trim(),
                      url: normalized
                    });
                    addedUrls++;
                  }
                });
              });
            });

            if (!saveDirectory(current, backupStatus)) return;

            if (urlHeadingSelect && urlHeadingSelect.value) {
              populateLocationDropdown(urlHeadingSelect.value);
            }

            setStatus(
              backupStatus,
              "Restored " + addedLocations + " location(s) and " + addedUrls + " URL(s).",
              false
            );
          } catch (err) {
            setStatus(backupStatus, err.message || "Could not read backup file.", true);
          } finally {
            importBackupInput.value = "";
          }
        };
        reader.readAsText(file);
      });
    }

    // Directory: Heading checkboxes & Delete/Rename handlers
    if (grid) {
      grid.querySelectorAll(".select-checkbox--heading").forEach(function (cb) {
        cb.addEventListener("change", handleCheckboxChange);
      });
    }

    if (deleteSelectedBtn) {
      deleteSelectedBtn.addEventListener("click", function () {
        var checked = Array.prototype.slice.call(
          grid.querySelectorAll(".select-checkbox:checked")
        );
        if (checked.length === 0) return;

        var data = loadDirectory();
        var locationsToDelete = { header1: {}, header2: {}, header3: {} };
        var urlsToDelete = { header1: {}, header2: {}, header3: {} };

        checked.forEach(function (cb) {
          var heading = cb.dataset.heading;
          var locationId = cb.dataset.locationId;
          if (!heading || !locationId) return;

          if (cb.dataset.type === "location") {
            locationsToDelete[heading][locationId] = true;
          } else if (cb.dataset.type === "url" && cb.dataset.urlId) {
            if (!urlsToDelete[heading][locationId]) {
              urlsToDelete[heading][locationId] = {};
            }
            urlsToDelete[heading][locationId][cb.dataset.urlId] = true;
          }
        });

        HEADING_KEYS.forEach(function (headingKey) {
          data[headingKey] = (data[headingKey] || [])
            .filter(function (loc) {
              return !locationsToDelete[headingKey][loc.id];
            })
            .map(function (loc) {
              var urlMap = urlsToDelete[headingKey][loc.id];
              if (!urlMap) return loc;
              loc.urls = (loc.urls || []).filter(function (u) {
                return !urlMap[u.id];
              });
              return loc;
            });
        });

        if (!saveDirectory(data, null)) return;
        renderDirectory();
        setMode("view");
      });
    }

    if (renameSelectedBtn) {
      renameSelectedBtn.addEventListener("click", function () {
        var selected = grid.querySelector(".select-checkbox:checked");
        if (!selected || !renameEditor || !renameInput) return;

        var type = selected.dataset.type;
        var heading = selected.dataset.heading;
        var locationId = selected.dataset.locationId;
        var urlId = selected.dataset.urlId;
        var currentName = "";
        var labelText = "New Name";

        if (type === "heading") {
          currentName = HEADING_LABELS[heading] || heading;
          labelText = "Rename Header";
        } else {
          var data = loadDirectory();
          var loc = (data[heading] || []).find(function (l) {
            return l.id === locationId;
          });
          if (!loc) return;

          if (type === "location") {
            currentName = loc.name;
            labelText = "Rename Location";
          } else if (type === "url") {
            var urlObj = (loc.urls || []).find(function (u) {
              return u.id === urlId;
            });
            if (!urlObj) return;
            currentName = urlObj.label;
            labelText = "Rename Link";
          }
        }

        activeRenameTarget = {
          type: type,
          heading: heading,
          locationId: locationId,
          urlId: urlId
        };

        if (renameInputLabel) renameInputLabel.textContent = labelText;
        renameInput.value = currentName;
        if (renameStatus) {
          renameStatus.textContent = "";
          renameStatus.className = "form-status";
        }
        renameEditor.hidden = false;
        renameInput.focus();
        renameInput.select();
      });
    }

    if (renameEditor) {
      renameEditor.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!activeRenameTarget || !renameInput) return;

        var newName = renameInput.value.trim();
        if (!newName) {
          setStatus(renameStatus, "Name cannot be empty.", true);
          renameInput.focus();
          return;
        }

        var target = activeRenameTarget;
        if (target.type === "heading") {
          var labels = loadHeadingLabels();
          labels[target.heading] = newName;
          saveHeadingLabels(labels);
          syncHeadingSelectOptions();
        } else {
          var data = loadDirectory();
          var locs = data[target.heading] || [];
          var loc = locs.find(function (l) {
            return l.id === target.locationId;
          });
          if (!loc) return;

          if (target.type === "location") {
            var duplicateLoc = locs.some(function (l) {
              return l.id !== loc.id && l.name.toLowerCase() === newName.toLowerCase();
            });
            if (duplicateLoc) {
              setStatus(renameStatus, "A location with that name already exists under this header.", true);
              renameInput.focus();
              return;
            }
            loc.name = newName;
          } else if (target.type === "url") {
            var urlObj = (loc.urls || []).find(function (u) {
              return u.id === target.urlId;
            });
            if (!urlObj) return;
            urlObj.label = newName;
          }

          if (!saveDirectory(data, renameStatus)) return;
        }

        renderDirectory();
        setMode("view");
      });
    }

    if (cancelRenameInputBtn) {
      cancelRenameInputBtn.addEventListener("click", function () {
        hideRenameEditor();
      });
    }

    if (toggleRenameModeBtn) {
      toggleRenameModeBtn.addEventListener("click", function () {
        setMode("rename");
      });
    }

    if (cancelRenameModeBtn) {
      cancelRenameModeBtn.addEventListener("click", function () {
        setMode("view");
      });
    }

    if (toggleDeleteModeBtn) {
      toggleDeleteModeBtn.addEventListener("click", function () {
        setMode("delete");
      });
    }

    if (cancelDeleteModeBtn) {
      cancelDeleteModeBtn.addEventListener("click", function () {
        setMode("view");
      });
    }

    // Initial render
    syncHeadingSelectOptions();
    renderDirectory();
    setMode("view");
    switchView(window.location.hash === "#home" ? "home" : "links");
  }

  /* ------------------------------------------------------------------------
     Theme Toggle & Floating Ambient Background
     ------------------------------------------------------------------------ */
  var THEME_KEY = "weblinks_theme";

  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
    } catch (e) {
      return "light";
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
      // Ignore storage errors
    }

    var toggleBtn = document.getElementById("themeToggleBtn");
    if (!toggleBtn) return;

    var iconEl = toggleBtn.querySelector(".theme-toggle-icon");
    var labelEl = toggleBtn.querySelector(".theme-toggle-label");
    var isDark = theme === "dark";

    if (iconEl) iconEl.innerHTML = isDark ? "&#9728;" : "&#9790;";
    if (labelEl) labelEl.textContent = isDark ? "Light" : "Dark";
    toggleBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    toggleBtn.setAttribute("aria-pressed", isDark ? "true" : "false");
  }

  function initAmbientCanvas() {
    var canvas = document.getElementById("bgAmbient");
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext("2d");
    var prefersReducedMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var width = 0;
    var height = 0;
    var particles = [];
    var rafId = null;

    function createParticles() {
      var isDark = document.documentElement.getAttribute("data-theme") === "dark";
      var count = isDark ? 75 : 42;
      particles = [];

      for (var i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * (isDark ? 0.18 : 0.24),
          vy: (isDark ? -0.06 : -0.12) - Math.random() * 0.16,
          size: isDark ? 0.8 + Math.random() * 1.8 : 2.5 + Math.random() * 5.5,
          alpha: 0.25 + Math.random() * 0.65,
          twinkleSpeed: 0.012 + Math.random() * 0.025,
          phase: Math.random() * Math.PI * 2,
          kind: i % 5 === 0 ? "sparkle" : i % 3 === 0 ? "ring" : "dot"
        });
      }
    }

    function resizeCanvas() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles();
    }

    function drawFourPointStar(x, y, radius, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (var i = 0; i < 4; i++) {
        var angle = (i * Math.PI) / 2;
        var ox = Math.cos(angle) * radius;
        var oy = Math.sin(angle) * radius;
        var ix = Math.cos(angle + Math.PI / 4) * (radius * 0.28);
        var iy = Math.sin(angle + Math.PI / 4) * (radius * 0.28);
        if (i === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
        ctx.lineTo(ix, iy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function renderFrame() {
      var isDark = document.documentElement.getAttribute("data-theme") === "dark";
      ctx.clearRect(0, 0, width, height);

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];

        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          p.phase += p.twinkleSpeed;

          if (p.y < -16) p.y = height + 16;
          if (p.y > height + 16) p.y = -16;
          if (p.x < -16) p.x = width + 16;
          if (p.x > width + 16) p.x = -16;
        }

        var pulse = 0.6 + 0.4 * Math.sin(p.phase);
        var alpha = p.alpha * pulse;

        if (isDark) {
          var starColor = p.kind === "ring" ? "#93c5fd" : "#f8fafc";
          if (p.kind === "sparkle") {
            drawFourPointStar(p.x, p.y, p.size * 2.1, alpha, starColor);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = starColor;
            ctx.globalAlpha = alpha;
            ctx.fill();
          }
        } else {
          var lightColor = p.kind === "ring" ? "#0f4c81" : "#3b82f6";
          if (p.kind === "sparkle") {
            drawFourPointStar(p.x, p.y, p.size * 1.15, alpha * 0.35, "#0f4c81");
          } else if (p.kind === "ring") {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.strokeStyle = lightColor;
            ctx.lineWidth = 1.25;
            ctx.globalAlpha = alpha * 0.28;
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
            ctx.fillStyle = lightColor;
            ctx.globalAlpha = alpha * 0.22;
            ctx.fill();
          }
        }
      }

      ctx.globalAlpha = 1;

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    }

    resizeCanvas();
    renderFrame();

    window.addEventListener("resize", function () {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeCanvas();
      renderFrame();
    });

    return {
      refreshForTheme: function () {
        if (rafId) window.cancelAnimationFrame(rafId);
        createParticles();
        renderFrame();
      }
    };
  }

  applyTheme(getSavedTheme());

  document.addEventListener("DOMContentLoaded", function () {
    applyTheme(getSavedTheme());
    var ambient = initAmbientCanvas();

    var themeToggleBtn = document.getElementById("themeToggleBtn");
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener("click", function () {
        var current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        var next = current === "dark" ? "light" : "dark";
        applyTheme(next);
        if (ambient) ambient.refreshForTheme();
      });
    }

    initApp();
  });
})();
