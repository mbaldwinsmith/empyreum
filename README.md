# Empyreum · Bible Visualiser

[![Empyreum · Explore Scripture and Tradition](web/discovery/sky.png)](https://www.empyreum.live/)

[![Open the atlas](https://img.shields.io/badge/Explore-Scripture-30538B)](https://www.empyreum.live/) [![Bible cross-references](https://img.shields.io/badge/Map-All%20verses-946823)](https://www.empyreum.live/?view=all) [![Fathers and Tradition](https://img.shields.io/badge/Read-Church%20Fathers-7253A3)](https://www.empyreum.live/?sources) [![Code licence MIT](https://img.shields.io/badge/Code-MIT-287A61)](LICENSE)

Where can one verse take you? Follow a thread between passages, compare translations or find out how a writer in the early Church read the same words. Empyreum is a free, open-source atlas of Scripture and Tradition. You can use the map or a text list, without creating an account.

**Start here** opens seven guided readings. Try [Mary and the Ark](https://www.empyreum.live/explore/mary-and-the-ark/), [the Word in John 1](https://www.empyreum.live/explore/the-logos/) or [the Desert Fathers and Mothers](https://www.empyreum.live/explore/desert-fathers/). On a phone, open the menu to find the guides again.

Choose **Share map** to send a link, download a picture or QR code, or copy the embed code. In the reader choose **Share passage** under **More** on small screens. Select a single verse to include its wording on the card. A chapter or range gets a reference card. Links reopen the selection, while images capture the current viewing angle.

[Read Scripture](https://www.empyreum.live/) · [Development guide](DEVELOPING.md) · [Task board](TASKS.md) · [Research archive](dev/README.md)

### Using the atlas

Empyreum opens on a 3D constellation of the books of the Douay–Rheims Bible. Drag to rotate. Scroll over a star or pinch around it to zoom. Pan with a right drag, Shift and drag, or two fingers. Click or tap a Scripture star or its label once to read beside the map, or below it on a phone. The sky stays interactive and keeps its selection and camera angle. Choose a different star to preview another passage. Choose the same star again to switch the map to it, or double-click or double-tap it to switch directly. Use **Expand** for the full reading tools, **Split** to read alongside the map again and **Close** to restore the explorer. Zoom closer for longer labels and short previews of available passages. You can also choose from the list and press **Read**. With the sky focused, use the arrow keys to rotate, **+** and **−** to zoom, **Enter** to centre the selection and **Home** to reset. The list works without graphics.

**Focus** centres the selection and fits its visible links. In All verses it fits the chapter. **Back** retraces camera movements within the map. Turn Focus off to restore the framing from before you focused. Keyboard shortcuts include **Shift + arrows** for panning, **F** for Focus and **Backspace** for camera Back. In Living Cosmos, press a card to read its passage or details and press it again to explore its links. Drag the cards to pan, use **Focus** for the card nearest the centre and **← View** to retrace the camera. The upper **← Back** button returns to the preceding topic.

In **Living Cosmos**, choose **Trace a connection** from either the map or the text list. Try a guided path, or choose a starting star and a destination. Step through the numbered stars to inspect each record and its sources. The search follows listed passages and editorial links in either direction. **Include shared verses** also allows partial overlaps. A route shows how records connect without implying agreement or quotation. **Return** or Escape restores the previous view. **Explore this star** moves the map or list to the selected step.

Open **Sky key** to choose Adaptive, Minimal, Balanced or Detailed labels. The choice stays on this device if storage is available. A large gold ring marks the selection. Smaller rings identify connected stars and match their group colours. Hover over a star, line or list entry, or use Tab to focus a reference, to trace a connection. A numbered arrow leads to a destination outside the view. Select the arrow to fly there and use **Back** to return.

In **Free view**, **Group by** arranges related stars into small constellations. Tap a group name to zoom in or pinch over its stars. Labels appear as space opens up. On narrow screens the groups sit in rows around the central star, with camera controls below. At the centre, the first **+** previews which group the next **+** will enter. The line beneath the map names the nearest group as you explore. **Back** retraces each move. Each star sits in one group, using its first shared value. **Other links** keeps unmatched stars visible. Counts on the map show where stars are placed.

**All clusters** appears when two or more references share a recorded detail that narrows the selection. For example, choose the Blessed Virgin Mary and filter by book, author, theme or type of reading. A reading can involve several books. Its title may name a different book from the matching passage shown in the list. The clusters preserve source order and make no new claims about agreement, authorship or typology. Clear the cluster to restore the full list. **Focus** fits the selected links.

Choose [**All verses**](https://www.empyreum.live/?view=all) to explore one edition. Select a region, book and chapter to move from the whole sky to individual verses. Each step selects the first indexed text in that group. **+** moves towards the selection. Drag to rotate, use two fingers to pan or pinch around any star. Left and right step through the edition, Home resets the view and Enter opens the passage.

A book’s allocated area is proportional to its number of indexed text entries. A printed verse bridge stays together as one star. Publisher notes do not become stars. Ten colours distinguish traditional collections where present. History includes the Maccabees, Wisdom and Poetry includes the Psalms, and Hebrews sits with the Pauline Epistles for navigation. These groupings do not decide authorship or change the edition’s canon or numbering.

Choose a verse or select **Show threads** for gold arcs to other verses in the same edition. The list identifies incoming, outgoing and reciprocal links from the available OpenBible.info data and publisher references. Reciprocal links share one destination. Nearby stars alone imply no connection. Follow a listed address to inspect it, use **Back** to restore the previous view and selection, or use **Read** to open the passage. **Focus** isolates a chapter and hides the arcs while you study it.

**Test performance** below the verse controls runs locally. It rotates five synthetic fields (1,000, 5,000, 10,000, 35,000 and 100,000 points), then the selected Bible. Each run warms up for ten frames and samples 60 animation intervals with projection, Canvas 2D drawing and one nearest-star search per frame. Average FPS includes browser scheduling. Median and 95th percentile times cover projection, pixel writes, canvas submission and picking, excluding the wait for display. If a field cannot complete in three seconds, the remaining work runs in short batches with FPS marked unavailable. Results depend on device, refresh rate, window size and load. They stay on the page. Keep the tab visible and the window size fixed during the test.

Choose [**Empyrean**](https://www.empyreum.live/?view=empyrean) for a Christ-centred view. Start at the top of the innermost ring and read clockwise. One press opens the reading. A second press on the same star changes the selection within the ring. With the picker, use **Chapters** and **Verses** to explore or **Read** to open the selection. Try Psalms 118 in the Douay–Rheims. Its 176 verses appear in three groups. The picker reaches all three.

The gold Chi-Rho opens readings matched by the existing search for the Son. Ring position expresses reading order only. Choose **Catholic** or **Eastern Orthodox** and use **ⓘ** for the specific source, local variations, combined volumes and missing books. The dotted rim holds other volumes in the edition or linked passages beyond the displayed group. Switch back to **Cosmos** to explore the other layers.

In **Cosmos**, change **Scripture** to **Figures**. Try **The Blessed Virgin Mary**. The map shows only the selected figure and its links in the chosen category. Use the figure picker to switch people. All references appear in one continuous list. Zoom in for more labels or choose a number in the list to read the full title and evidence. Use **All links** to narrow the map to Scripture, typology and themes, Tradition or worship. A shared reading may concern someone else. In the reader, **References** takes you back to matching subjects. The gold stars mark divine names and the blue diamonds mark people. Searches are deliberately selective. A name alone can refer to several people.

In the Blessed Virgin Mary’s **Tradition** tab, open **The Joy of St John in the Womb**. Compare St David’s dance in 2 Samuel 6 with St John’s leap in Luke 1, then choose **References** to return to St Jacob of Serugh. To explore all four witnesses together, arrange St Mary’s stars by **Theme** and choose **St Mary and the Ark**. You can also reach them from [**St Mary, the living Ark**](https://www.empyreum.live/?view=connections&id=connection%2F35887d74f7cea290).

**Shared wording** includes 3 and 4 Maccabees. Try **Moisture in the furnace** and compare 3 Maccabees 6:6 with Greek Daniel 3:50. **Liturgy** finds biblical wording about prayer, the breaking of bread and the Lord’s supper. These text matches leave questions of influence and use by a particular Church open.

[**Fathers and Tradition**](https://www.empyreum.live/?sources) opens a searchable index of 68,240 entries from [SermonIndex](https://huggingface.co/datasets/sermonindex/early-church-fathers) and a reading room with 38 source links. You can also enter from **Library**, **Golden Thread** or the reader’s **References**. Search **John 1:1**, inspect the source chapter and open the same printed address in WEB British. Return through **References** to see entries for the verse. Other editions open the full index for manual comparison.

Choose **Show in sky** on an index entry or open [**John 1:1 in Citations**](https://www.empyreum.live/?view=citations&q=John%201%3A1). Its 100 entries form 35 lines, one per attribution label. Zoom in for names or scroll the list of attributions. **St Augustine of Hippo × 12** opens twelve source records. Choose **All addresses for this attribution** to explore further, then **All at** a verse to compare other witnesses. A shared address alone cannot establish agreement.

Explore [**Councils in the sky**](https://www.empyreum.live/?view=documents&q=Councils) or select **Reading room** from the layer menu to see all nine collections. Each line connects a collection to one of its listed sources. Choose a document or its numbered button to inspect the title, edition and external link.

In **Reading room**, choose **Councils** for 15 sections covering the seven Ecumenical Councils. A letter, a decree and a later editor’s comments have distinct authors and authority. Preserve that distinction when following the links. The [catalogue](dev/README.md#fathers-and-tradition-import) retains reported attributions, including transmissions through St Thomas Aquinas. Quotations stay with their sources. Verse numbering can differ.

[**Reviewed connections**](https://www.empyreum.live/?view=connections) includes 530 entries. Open [The Blessed Virgin Mary](https://www.empyreum.live/?view=figures&id=mary) in Figures to explore five readings under **Typology & themes**, including [the woman clothed with the sun](https://www.empyreum.live/?view=connections&id=connection%2Ff729e6fbf451e57f). Explore 27 Golden Threads, seven companion readings, patristic witnesses, journeys in Acts and word studies. Choose a star or its list entry and open **Details**. Start with [The Eucharist](https://www.empyreum.live/?view=connections&id=connection%2F38d9c9a6fbf1775f). The claim identifies what its witness supports. The WEB British readings are suggestions for study. Follow **References** from the passage to find its connections. Numbering can vary by edition.

**Into the Desert** gathers 48 readings from sixteen guides. In **Fathers & Tradition**, open **Sayings of the Desert**, or start with [St Syncletica](https://www.empyreum.live/?view=connections&id=connection%2F0d47257fb0fcdaf1). Each reading names the voice, distinguishes the source from the invitation to prayer and links to both Scripture and the cited edition. “Direct citation” applies to the surrounding source passage. An editorial pairing is a suggestion for prayer. The six new Golden Threads run from *The Burning Heart* to *The Desert in Bloom*.

[**Liturgical Year**](https://www.empyreum.live/?year) includes five selected 2026 services and thirteen 2027 Gospel selections across US Roman, OCA and Church of England sources. Open a study passage and return to the same service. Choose **Apostolic Fathers** for the 18 early texts and their sources.

[**On the Incarnation of the Word**](https://www.empyreum.live/?view=connections&id=connection%2Ff62d6d1268b49c6f) opens the St Athanasius entry. Choose **Read in Empyreum** for all 57 sections, or start at [§54 on deification](https://www.empyreum.live/?view=connections&id=connection%2F11c637fb4e78bced). The paragraph selector jumps by section. Each heading links to its comparison witness. [Edition and scope](dev/connections.md#following-the-word).

[**Full writings in Cosmos**](https://www.empyreum.live/?view=writings) groups 1,046 readings into 31 collections. Search for an author or title, then choose a purple square or its numbered button to read. Try [John 1:1](https://www.empyreum.live/?view=writings&q=John%201%3A1) to compare one tractate by St Augustine and three homilies by St John Chrysostom. A verse search uses the opening address only. **Show in sky** returns to the writing’s place in its collection.

[**History & writings**](https://www.empyreum.live/?history) opens a timeline and 1,046 texts including the Apostolic Fathers. Choose **Writings**, search for John 1:1 and open **Tractate 1**. Follow the WEB British link, then choose **References → History** to find the other writings that open at the same address. **Find titles & verses** uses the small directory. **Search full text** retrieves the collection on first use. [Sources and scope](sources/alpha/README.md#history-and-patristic-texts) explain the abridged Psalms, uncertain dates and withheld verse links.

**Patristics** opens the Fathers and their transmission. **Tradition** shows the complete set of guide cards from the two reviewed trails. Choose **Details** for the role of the witness, source links and any attribution caveats. In **Golden Thread** filter by author or source, work and tradition. Each hidden step keeps its place in the sequence.

Choose **← Map** to return to the constellation. **Bible reader** reopens your selection. **Library** offers **Douay–Rheims**, **Brenton Septuagint**, **WEB British**, offline downloads and local files.

Try [the opening prayer of the Miserere](https://www.empyreum.live/#v1/edition:engDRA/snapshot:2b109e276efe831d20ffb722b73b165f7ec3300b9a9d99ae110de4a0046fdd15/v/segment:584ea07ad17d42c2848bc368b87a7623) and choose **Compare**. Douay–Rheims and Brenton number the heading, so their Psalm 50 verse 3 corresponds to WEB British Psalm 51 verse 1. Search **Miserere** to see all three. Where a verse crosses a boundary, Compare keeps the whole group together. Use **Choose a chapter manually** for any other pair of chapters. On phones the two readings stack in pairs.

**Browse by tradition** in the reader offers the Catholic USCCB order and the Orthodox Liturgical English Bible order for the selected edition. It identifies missing books and variant divisions. The normal book selector and search retain the complete native edition. **Suggest a correction** opens a local preview beneath a reading, match or claim. Copy it or continue to GitHub, where you can decide whether to post it publicly.

In **Golden Thread**, expand **The Word in the beginning** or **From manna to the Eucharist** to follow the guided readings and inspect the sources. Relevant entries also appear in **References**. The guided readings preserve each witness’s interpretation separately from publisher cross-references.

Choose **Golden Thread** beneath the sky to explore a route between two verses. Filter by book, verse or edition, select the endpoints and press **Trace thread**. Open **Source** at each step to see which way a reference points. You can disable reverse steps. **Copy thread link** preserves the route and filters for this release. Only verses with published connections appear here. Use **Find** for the rest of Scripture.

**Find** groups results by collection. Try **John 1:1** to see suggested readings, services and writing openings. Select **Include citations and documents** to load the larger index. A verse query checks printed reading ranges and exact writing openings. A matching address does not establish agreement across editions. For a word such as **λόγος**, choose an edition link and narrow the results by book. Spelling counts differ from lemma counts.

In **Reviewed connections**, choose **Related stars** to follow a neighbour with the numbered controls or **Previous star** to retrace your steps. The category labels describe the destination. A path between stars is a browsing aid. Open **Details** for the actual claim and evidence.

**Bookmarks → Saved connections and backup** keeps links to approved revisions. Study exports include unencrypted notes, bookmarks and connection identifiers. Keep them private. Restore merges records and keeps existing notes. Use the offline library for permitted Scripture downloads. The saved connections themselves require the online catalogue.

Use **Find** beneath the sky to search all three English editions or choose one. Phrases match consecutive words within a verse. You can require exact punctuation. Missing editions are identified in the results.

Select the gold passage heading to reach the controls. Choose a book, chapter and verse or use **Find** for a reference, range or phrase within the current edition or across the three online editions. Try **John 3:16–18** or choose **Browse named passages** and open the **Benedicite**. **Save** bookmarks a chapter, verse or range in your browser. **Copy link** opens a published passage directly.

All [344,799 OpenBible suggestions](sources/alpha/README.md#cross-book-ranges-and-constellation-layers) have a reading in at least one online edition. Choose a line or its numbered entry to see the original citation alongside the address in your edition. In Douay–Rheims, Genesis 1:1 leads to Psalm 103:24 under the original OpenBible reference Psalm 104:24. Where an edition lacks a reliable match, the book view offers another edition by name. These are reading suggestions. Verse boundaries and wording can differ.

Choose **2 Maccabees** in the book sky and follow **Deuteronomy**. The two references at 2 Maccabees 7:6 open in WEB British, the edition that prints them. **Book links** returns to the wider view when there is no local note. See the [coverage audit](sources/alpha/README.md#edition-routing-and-deuterocanonical-notes).

From a selected verse, use Tab to reach **Reading tools ↑** and jump back to the toolbar. **Lectio** opens the selected passage in quiet reading. Use **References and trail** to inspect its sources and add a reading to the current session’s trail. **Print** includes the passage, credits, trail and references. **Return** takes you back to your place.

Open the [Offline library](https://www.empyreum.live/offline/) while connected. Each edition lists its coverage, download size and credit. Choose **Save on this device** and wait for **Saved**. Bookmark the offline library or add it to your home screen, then reopen it in the same browser to read. The library checks the complete edition before replacing an older copy. Remove a copy here without clearing your notes or bookmarks. A source revision change requires a fresh download. Saved copies can be lost if the browser clears its storage. The full original-language tools, commentary and wider atlas require a connection.

[**In the beginning**](https://www.empyreum.live/offline/john-prologue.html) pairs John 1:1–14 with a Greek word study of *λόγος*. Choose **Save on this device** in the offline library to keep both together. Select a verse number to bookmark it. The passage follows the [2006 World English Bible wording](dev/phase-three.md).

Use **Download for offline reading** to save a complete, self-contained edition. Each English download includes its text. Online, **References** opens selected parallel readings and publisher references, including continued lists. **Cosmos** lets you explore the current chapter, its references and the wider book inventory in 3D. Use the scale beside the star list to move between books, chapters and verses. **Open a bundle** still works for [private study files](DEVELOPING.md#private-study-copies).

[Open Word study](https://www.empyreum.live/?words) to explore Hebrew, Greek and Latin online. Choose a source, open a book or search a word. Try בראשית with relaxed spelling, λόγος as a form and lemma, or Verbum in Latin. Open [the first λόγος in John 1:1](https://www.empyreum.live/?words#w1/f80566bff8519e240455fe52d09e304525b44801aaf6a7798881c1dd03cbb10d/John/1/b15597e257f53f7bf09d212a) and choose **Compare with** to read Verbum in the Clementine Vulgate. See the [release notes and credits](sources/alpha/README.md).

## 1. The purpose of Empyreum

### The finished atlas

In its finished form, Empyreum will bring **Sacred Scripture, patristics and the living Tradition of the Church** into one interactive, three-dimensional map. Readers will be able to compare Catholic and Orthodox biblical editions, open the writings of the Fathers, and trace a passage through creeds, councils, sacramental theology and the prayers of the Church year.

A reader could follow manna in the wilderness to John 6, open a homily on the Bread of Life, then explore how Christians celebrate the Eucharist. Each step will name its witness and distinguish a biblical quotation from a theological reading. The same journey will be available as a list, a guided study or a quiet space for *lectio divina*.

Imagine hearing the *Benedicite* at Morning Prayer and wondering where the words came from. Search for “all ye works of the Lord” and a star opens on three young men singing in a furnace. Follow the song into Roman Lauds or Byzantine Matins. Return to Daniel and read the whole prayer.

Empyreum will be a free, open-source atlas for readers, catechists and prayer groups. It will let people explore how Christians have read, interpreted and prayed Scripture across traditions. The guiding question for every connection is **“Who makes this connection, and where can I read it for myself?”**

### The first complete journey

**Find the passage.** Accept a biblical reference, a phrase or a liturgical title. “Song of the Three”, “Benedicite” and “Daniel 3” should all lead to the canticle, with the surrounding chapter a single action away.

**Explore the evidence.** Open a reading panel beside the stars. Show the selected edition, the passage in context and a short list of connections grouped by use. Selecting a line reveals its source and an explanation.

**Take the thread home.** Let the reader copy a stable link, print the references or enter a quiet reading view. Preserve the route back to the original passage even after changing editions.

### What belongs in the first release

Make every approved book searchable in the star map and plain list. Use Daniel 3 for the first guided journey, with Roman and Byzantine witnesses and an optional Anglican route through the Benedicite.

Borrow the idea of inspecting the evidence behind each link from [The Firmament](https://www.anselm-project.com/firmament/about). Build an independent dataset. Defer accounts, generated answers, recorded audio and complete liturgical calendars until readers can reliably find, follow and verify a passage.

## 2. Ways to explore

A single collection of passages, people, works and services should support several ways of seeing the same material. Switching views keeps the selected passage, edition and route intact. The first release needs Cosmos and a quiet reading view.

| View | What the reader can do |
| --- | --- |
| **Cosmos** | Fly among books and passages. Select a star to reveal its immediate neighbours and the evidence for each link. |
| **Empyrean** | Arrange books in concentric spheres around Christ. Choose a book to unfold its chapters in reading order. |
| **History** | Follow biblical events or the later history of interpretation. Display uncertain dates as ranges. |
| **Liturgical Year** | Choose a calendar and feast to see its readings, canticles and prayers. Identify the rite and local use. |
| **Golden Thread** | Choose two subjects and follow a supported route between them. Inspect the reason for every step. |
| **Lectio Divina** | Let the sky recede. Read a passage without motion or prompts and reveal related texts only on request. |

### Layers readers can combine

**Scripture and language.** Search Greek, Hebrew and Latin from the first release. Select a word to see where it recurs, its dictionary form where known and any reviewed links to translations.

**Fathers and worship.** A reader of John 1 can choose a particular homily and see the passage in context. A reader starting with a canticle can work back from the service to its biblical source.

**Typology and doctrine.** Offer guided threads on manna and the Eucharist, St Mary and the Ark, or the Flood and Baptism. Name the author or text that draws each parallel. Keep a council’s wording distinct from a later commentary on it.

**Traditions.** Offer Roman Catholic and Byzantine Orthodox starting views, with an optional Anglican layer. Let readers compare witnesses side by side, including disagreements. State which church, rite or edition each view represents.

## 3. The colours of the stars

Draw on Byzantine mosaics, illuminated manuscripts and the celestial spheres of Dante’s Paradiso. Against a midnight-blue field (#0B1224), each point of light should tell the reader what kind of thing they are looking at. A line tells them how two things are related.

| Node colour | Hex value | Meaning and examples |
| --- | --- | --- |
| ![Gold](https://img.shields.io/badge/Gold-FFD76A?style=flat-square) | `#FFD76A` | Divine persons and revelation. The Father, the Son and the Holy Spirit. |
| ![Pearl white](https://img.shields.io/badge/Pearl%20white-F6F4EC?style=flat-square) | `#F6F4EC` | Sacred Scripture. Books, passages and individual verses. |
| ![Marian blue](https://img.shields.io/badge/Marian%20blue-83B8FF?style=flat-square) | `#83B8FF` | Saints and biblical people. The Blessed Virgin Mary, St Moses and the three young men. |
| ![Imperial purple](https://img.shields.io/badge/Imperial%20purple-C4A0FF?style=flat-square) | `#C4A0FF` | Patristic writings. Homilies, letters and commentaries. |
| ![Ruby](https://img.shields.io/badge/Ruby-FF788A?style=flat-square) | `#FF788A` | Sacraments and liturgy. The Eucharist, offices, feasts and canticles. |
| ![Emerald](https://img.shields.io/badge/Emerald-58DBAA?style=flat-square) | `#58DBAA` | Creation and sacred geography. The Jordan, Sinai and the heavens. |
| ![Amber](https://img.shields.io/badge/Amber-FF9E50?style=flat-square) | `#FF9E50` | Typology and theological themes. New creation, theosis and divine wisdom. |

The catalogue adds five symbols to the sky key. A lavender ◇ marks an attribution label, a turquoise ▣ a council document, an apricot ✧ a creed and a pale blue ▤ a general reading collection. A grey ○ marks an index address with no running verse available for comparison. The text list keeps the full labels, including qualifications and intermediaries.

### How to read the sky

**Colour identifies the subject.** A verse about the Blessed Virgin Mary remains pearl white. Her own star is blue. A Marian feast is ruby. Keep a single primary category per node and use tags for additional associations.

**Lines identify the relationship.** Give direct citations a solid line, liturgical uses a double line and interpretive links a dashed line. Show the verb on focus and repeat it in the reading panel. Keep unreviewed suggestions out of the public map.

**Light guides attention.** Highlight the selected star with a ring and soften distant stars. Brightness indicates focus alone. A text with fewer indexed references must never appear less authoritative.

**Make every route accessible.** Pair each colour with a distinct shape and a text label. Offer keyboard navigation, a visible focus indicator, reduced motion and a list view. Test the proposed swatches against the dark field and in greyscale.

## 4. Datasets and editions

Start with downloadable editions and a small set of reviewed references. Record the source, edition, retrieval date, licence, required credit and permitted uses for every import. Retain a link to the publisher wherever an extract cannot be republished.

| Source | Use in Empyreum | Scope and checks |
| --- | --- | --- |
| **[Douay–Rheims](https://ebible.org/bible/details.php?id=engDRA)** | Base Catholic text in English. Import the 1899 USFM files. | Public domain. Keep its book names and add modern search aliases. |
| **[Brenton’s Septuagint](https://ebible.org/bible/details.php?id=eng-Brenton)** | English witness to the Greek Old Testament, including Psalm 151. | Public domain. Check the inventory against each Orthodox edition. |
| **[OpenBible.info](https://www.openbible.info/labs/cross-references/)** | Explore [344,799 source rows](sources/alpha/README.md#openbible-network--26-december-2026) at book, chapter and verse scale. | Credit under CC BY. Import references only. Audit gaps in the Deuterocanon. |
| **[SermonIndex](https://huggingface.co/datasets/sermonindex/early-church-fathers)** | Find patristic excerpts by verse and work. | CC BY 4.0 alignment covers 66 books. Check excerpt rights and attributions. |
| **[Catena](https://huggingface.co/datasets/TheAlvaroBalbin/catena)** | Connect the Vulgate, Catena Aurea and Summa to Scripture. | Check paired verse keys and editions. Identify the compiler of each extract. |
| **[BiblIndex](https://www.biblindex.org/en/overview)** | Trace quotations and allusions in Eastern and Western works. | Use as a research index. Confirm permission before any bulk reuse. |
| **[Open Scriptures](https://github.com/openscriptures/morphhb) and [MorphGNT](https://github.com/morphgnt/sblgnt)** | Add Hebrew Bible and Greek New Testament word forms. | Check annotation and text rights separately. Source Greek Old Testament data independently. |

### Closing the gaps

Track coverage by book and by relationship type. Sample Wisdom, Sirach, Tobit, the Greek passages in Esther and Daniel, and Psalm 151 separately. A blank result should say whether a book is outside the selected edition, still awaiting indexing or has no recorded connection.

Publish a source register with each release. Keep the code licence separate from the permissions for texts, annotations, recordings and images. Use links and original summaries for modern service books until reuse rights are established.

### Which sources to bring in first

Import every book supplied in Douay–Rheims, Brenton’s Septuagint and the World English Bible British Edition with Deuterocanon (WEB British). Use the first two for reading and the third to check coverage and numbering. Treat STEP Bible and OpenBible links as candidates for review.

| Source | How we would use it | Credit and limits |
| --- | --- | --- |
| **[WEB British](https://ebible.org/bible/details.php?all=1&id=eng-webbe) with Deuterocanon** | Compare contemporary English. Preserve Daniel and Greek Daniel as separate texts. | Public domain via eBible.org. Observe the [publisher’s naming request](https://ebible.org/eng-webbe/copyright.htm) if changing the text. |
| **[STEP Bible data](https://github.com/STEPBible/STEPBible-Data)** | TVTMS suggests verse matches. TIPNR distinguishes namesakes. TBESG supplies Greek definitions. | Credit [STEP Bible](https://www.stepbible.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Record changes. Leave generated biographies out of the first import. |
| **[Clementine Vulgate](https://www.crosswire.org/sword/copyright/ModInfoCopyright.jsp?modName=VulgClementine)** | Compare Latin readings and traditional book names. | Public domain. Credit the Clementine Vulgate Project via CrossWire. |
| **[Open Scriptures Hebrew Bible](https://github.com/openscriptures/morphhb/blob/master/LICENSE.md)** | Link words to dictionary forms and grammatical information. | Public-domain base text. Use the project’s specified credit for CC BY 4.0 annotations. |
| **[SBL Greek NT](https://github.com/Faithlife/SBLGNT) and MorphGNT** | Read the Greek New Testament and optionally explore its grammar. | SBL text under CC BY 4.0. MorphGNT analysis under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). |
| **[Swete’s Greek Septuagint](https://github.com/nathans/lxx-swete)** | Compare Brenton with a named Greek witness. Check variant readings separately. | Data under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The repository’s MIT licence applies to code. |
| **[OpenBible geography](https://github.com/openbibleinfo/Bible-Geocoding-Data)** | Preserve alternative identifications of ancient places. | Core data under CC BY 4.0. Check maps and images separately. |

### How credit follows a passage

Keep the creator, title, edition, source link, required notices, licence and a record of changes with each import. Use them to generate the credit beside a passage, the source register and the acknowledgements in offline and printed copies. Check ShareAlike obligations before distributing adaptations.

**Example credit for the pilot.** Sir Lancelot Charles Lee Brenton, English Septuagint (1851), via eBible.org. Public domain. The comparison uses opening words from Daniel 3. The verse matches are Empyreum’s proposals.

## 5. How to keep connections trustworthy

### One song, several witnesses

Select each edition in the table to open Daniel 3 and find the angels. Each edition puts them at a different verse. Even within this short song, adding a fixed number to every reference would lead readers to the wrong words.

| Invocation | [Douay–Rheims](https://ebible.org/engDRA/DAN03.htm) | [Brenton](https://ebible.org/eng-Brenton/DAG03.htm) | [WEB British](https://ebible.org/eng-webbe/DAG03.htm) |
| --- | --- | --- | --- |
| **All works** | 3:57 | 3:57 | 3:58 |
| **Angels** | 3:58 | 3:59 | 3:60 |
| **Heavens** | 3:59 | 3:58 | 3:59 |

**What the pilot established.** On 22 December 2026 the SQLite pilot stored nine proposed matches from manually transcribed opening words. It kept each edition’s order and returned zero approved matches. The full imports now reproduce all nine addresses. The online reader includes these three groups of parallel invocations.

**Roman use.** Link Daniel 3:57 onwards to [Sunday Lauds](https://www.vatican.va/content/john-paul-ii/en/audiences/2001/documents/hf_jp-ii_aud_20010502.html) in weeks I and III of the Roman Psalter. Identify the particular extract used in the office.

**Byzantine use.** Show how the song supplies the end of the seventh and the whole of the eighth canticle at [Orthodox Matins](https://www.oca.org/reflections/metropolitan-tikhon/reflection-commemoration-daniel-three-holy-children). Let the reader follow the eighth canticle to the invocation of creation.

**Anglican use.** Link the shorter [Benedicite at Morning Prayer](https://www.churchofengland.org/liturgy/common-worship/daily-prayer/morning-and-evening-prayer-daily-prayer) to its selected lines. Mark omissions so the reader can see how a canticle was adapted for worship.

### Rules for publication

**Keep each witness distinct.** A quotation, a shared phrase, a liturgical use and an interpretation make different claims. Store the relationship, its direction, the exact source location, the edition, a short explanation and the review status. Preserve separate evidence from different authors.

**Check the claim against the source.** Software can verify that references resolve and that a quoted string exists. An editor must still check the context, attribution and tradition before publishing an interpretation. A passage cited through a later anthology should identify that intermediary.

**Use AI for discovery.** Keep suggestions in a private review queue. Require a source, a proposed relationship and a reason. Reject unsupported links. Give readers a way to report mistakes and record corrections in a public change log.

## 6. Research, verification and critic agents

We will use separate agents to discover connections, check the evidence and challenge how we present it. Each receives a specific question and records what it found. An editor decides what readers see.

### Research agents find possible connections

Give biblical, patristic and liturgical researchers the same starting passage. Each searches its own sources for quotations, allusions and uses in worship. Ask them to look for alternative readings as well as support for the proposed link.

**Record one claim at a time.** Name both ends of the connection, the verb joining them, the work, edition and exact location. Attach the relevant words in context, explain the inference and flag uncertainty. Keep a search lead private until it can be checked.

### Verification agents check the attribution

A second agent retrieves the cited passage independently. It checks the wording, verse numbering, speaker, authorship and surrounding argument before comparing its findings with the proposal. Two indexes repeating one anthology count as a single trail of evidence.

**A test case from John 6.** Suppose the Catena Aurea attributes a comment to a Church Father. Can we find it in the cited homily? If only the anthology can be verified, display “attributed to … in the Catena Aurea”. If the sources disagree, preserve both readings for an editor and withhold the disputed direct link.

### Critic agents challenge the result

**Theological review.** Ask a critic to make the strongest case against the proposed label. Does the author explicitly connect manna with the Eucharist, or has the editor supplied the parallel? Is one writer’s view presented as a teaching shared by both Churches? Return a narrower claim with evidence or recommend removing it.

**Reader experience.** Ask a usability critic to find the angels in both editions of Daniel 3, open the evidence and return to the Benedicite on a phone and by keyboard. Record where the route breaks, suggest a specific change and repeat the task. Compare the result with observations from readers, including people using assistive technology.

### Revise and retest

Send each objection back to the responsible agent with a concrete test. Keep the original claim, revision and evidence together. Add the revised example to the test suite.

### Human review before publication

A human editor reads the source in context, checks the attribution and tries the proposed route as a reader. The editor can approve the connection, request changes, reject it or seek specialist advice, recording the reasons for each decision. Only approved versions go live. Reopen the review if the source changes or a reader flags a problem.

## 7. Architecture, tooling and libraries

Empyreum will have two parts. A private workspace will hold source files, proposed connections and editorial decisions. A public web app will load a versioned set of approved texts and links. Readers can explore the atlas without an account, a live database connection or a call to an AI service.

### Prepare the data before it reaches the browser

**Import and preserve.** Use Python to read the Bible files, cross-reference lists and commentary indexes into SQLite. Keep the original references alongside the normalised data. Save each input version so an import can be reproduced.

**Align passages.** Store books, chapters, verses and ranges separately from edition-specific labels. Allow one passage to match several verses or only part of one. Include [Psalm numbering differences](https://npm.org/wp-content/uploads/2017/07/Numbering-of-Psalms-and-Psalm-Verses.pdf) and the reordered invocations in Daniel in the automated tests.

**Model the canon explicitly.** Record book order, titles and status for each named tradition and edition. Start with the 73-book Catholic canon and a documented Eastern Orthodox selection informed by [Orthodox guidance](https://www.oca.org/questions/scripture/canon-of-scripture). Check 1 Esdras, 3 Maccabees, the Prayer of Manasseh and Psalm 151 against the selected edition. Record appendix status where applicable.

**Build the map.** Assign stable identifiers to entities, index alternative names and keep a separate record for each sourced connection. Precompute star positions for each layout. Export a compact overview and smaller files by book or subject.

### Keep exploration responsive

Build the interface with TypeScript and Vite. Draw batches of stars with Three.js and lightweight shaders. Load labels and nearby links on selection. Run search and route finding in a Web Worker so a long search cannot freeze navigation.

For Golden Thread, favour short, well-sourced paths. Avoid routing every enquiry through a very common term. If no supported route exists under the current filters, identify those filters and offer to widen them.

### Release and test

Serve the initial files from GitHub Pages. Add an installable web app with versioned local storage for selected readings. Keep bookmarks on the device by default. Load the text view first if 3D graphics are unavailable.

Test on a modest phone and a desktop. Check touch controls, keyboard-only use, screen-reader order, slow connections and shared links after a data update. Record load times, memory use and search responsiveness before enlarging the map.

### How to import and check a new edition

Archive eBible’s USFM and read its XML (USFX) alongside it. Reconcile book, chapter, printed label and order. Genesis 31:50 and 50a in Brenton share a numeric key. Keep both. Index text, aliases, notes and links separately.

### Preserve the original

**Archive the release.** Save the original download and its notices together. Record the source address, edition, retrieval date, file checksum and parser version. Give a changed download a new record so an earlier reading remains reproducible.

**Read the structure.** Convert the publisher’s Scripture markup (USFM) into [structured JSON (USJ)](https://docs.usfm.bible/usfm/3.1.1/syntax.html). Keep headings, footnotes, cross-references and verse text separate. A verse can continue across a paragraph break. Preserve its printed label, including ranges and letters, and flag unfamiliar markers for inspection.

### Store what each witness says

**Edition and passage.** In SQLite, identify each text segment by its source version, book, chapter and printed label. Store its position separately. A table of proposed matches connects each passage to one or more segments, allowing split verses and changes of order. The [British edition’s contents](https://ebible.org/eng-webbe/) show why the book identifier matters even within one Bible.

**Reference and evidence.** Keep the original direction and range of an imported link. Store its source, wording and review history separately. Votes can help order the review queue. Only evidence from the text can support a stronger claim.

### A test for the Deuterocanon

The [note at 2 Maccabees 7:6](https://ebible.org/eng-webbe/2MA07.htm) in WEB British points to [Deuteronomy 31:21](https://ebible.org/eng-webbe/DEU31.htm) and [32:36](https://ebible.org/eng-webbe/DEU32.htm). Both targets now resolve in the private catalogue. The first has an explicit publisher tag. The second inherits the book name from that tag. The first passage describes how the song bears witness. The second speaks of compassion for God’s servants, words the brothers use in the midst of their suffering.

**Question for reviewers.** Which words, if any, would justify labelling either connection a direct quotation? If the evidence goes no further than a footnote, the reader should see “The editor refers to…” and be able to open that note.

### Checks before release

Reconcile each book with its source. Test lookup and text search in every book. A partial run fails. Resolve both Deuteronomy targets, rerun Daniel and compare a changed book with a clean rebuild. Reopen affected decisions when evidence or credits change.

### From an editorial decision to the reader

Consider a reader who follows the Benedicite to the angels in Daniel 3, changes Bible edition and copies the link. Four parts of the system have to agree on what that reader should see.

### Passages and editions

**Give the line a permanent identity.** Store the invocation of the angels once as a passage. Map it to Daniel 3:58 in the Douay–Rheims, 3:59 in Brenton and 3:60 in WEB British. Each mapping carries its own wording, reference and position in the chapter. The selected edition determines the order of the surrounding lines.

**Keep evidence separate.** A connection records its two endpoints and a verb such as “is sung at”. A separate evidence record names the service, source edition and location. If two services use the same line, the reader can inspect each use independently.

### Editorial controls

**Approve a specific revision.** Research, verification and critic agents write proposals and findings to a private queue. A human editor signs off the exact wording, evidence and attribution. A later edit creates a new draft and must pass review again. A disputed public claim can be withdrawn while the editor investigates.

**Build a public copy.** Export only approved revisions whose source terms allow the intended use. Where those terms permit references alone, publish the citation and link. Exclude private notes and reviewer details from every public file, including search indexes.

### The reading experience

**Keep one selection across views.** The reader, map and list share the passage ID, edition and active filters. Put these in the link after the # symbol so a static host can open it directly. Changing edition keeps the angels selected. Pressing Back restores the previous view.

**Handle gaps explicitly.** If an edition lacks a verified match, keep the source passage visible and offer another edition. If the reader has downloaded only part of the atlas, distinguish an unavailable file from a passage with no known connection.

### A release test across books

Open a shared link with 3D disabled. Remove Daniel from a test catalogue and add an unfamiliar book and trail. Use the same build to search, read, follow and share it. Check drafts stay out of the map, list, search and downloads.

### Recommended tools and libraries

Index each occurrence by edition, passage and position. Preserve spelling and reading direction. Load word indexes on demand. Link specific words or phrases across languages only with cited evidence.

| Responsibility | Suggested tools | What they do in Empyreum |
| --- | --- | --- |
| **Import** | Python and [USFM Grammar](https://pypi.org/project/usfm-grammar/) | Read structured Bible files, keeping verse text, notes and cross-references separate. |
| **Store and check** | [SQLite](https://docs.python.org/3/library/sqlite3.html) and [Pydantic](https://docs.pydantic.dev/latest/concepts/json_schema/) | Store passages, evidence and revisions. Generate a shared JSON schema for the files the reader expects. |
| **Web reader** | [TypeScript](https://www.typescriptlang.org/docs/), [Vite](https://vite.dev/guide/) and semantic HTML | Build the reading panel and keyboard controls first. Load the 3D view separately. |
| **Star map** | [Three.js](https://threejs.org/docs/pages/Points.html), [BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html) and shared [camera controls](web/src/sky-navigation.ts) | Draw stars in batches. Use shaders for glow and allow rotation and zoom. Keep text labels in HTML. |
| **Search** | [MiniSearch](https://lucaong.github.io/minisearch/) in a [Web Worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) | Resolve exact references first. Search aliases and phrases in the background. Split large indexes by book. |
| **Golden Thread** | [Graphology](https://graphology.github.io/standard-library/shortest-path.html) | Find paths among approved links. Filter by tradition before ranking paths. Show the evidence for every step. |
| **Offline reading** | [Vite PWA](https://vite-pwa-org.netlify.app/guide/), [Cache Storage](https://developer.mozilla.org/en-US/docs/Web/API/CacheStorage) and [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) | Cache the app and chosen books. Store bookmarks and reading preferences separately from replaceable files. |
| **Quality checks** | [pytest](https://docs.pytest.org/en/stable/), [Vitest](https://vitest.dev/guide/), [Playwright and axe-core](https://playwright.dev/docs/accessibility-testing) | Test imports, reference matching and complete reader journeys. Pair automated checks with manual keyboard and screen-reader trials. |

### Build and release

Keep the importer, shared data definitions, reader and test examples in version control. Use [uv](https://docs.astral.sh/uv/concepts/projects/sync/) for Python and [npm](https://docs.npmjs.com/cli/v11/commands/npm-ci/) for the web app, committing both lockfiles so contributors can reproduce the build.

Use [GitHub Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) to run the checks and publish the approved files to GitHub Pages. Give each release a manifest listing its data version and files. Keep the last successful build for rollback. An offline reader should switch versions only after all required files have arrived.

### When to add a server

Start with static hosting. Consider a separate service if editors need a shared review queue or if testing shows that the search index is too large for the target phones. Keep reading and browsing available independently of that service.

## 8. Development roadmap

Each stage ends with something a reader can try. Expand the collection only when the preceding journey remains usable and its sources can be checked.

### Current Scripture alpha

Three English editions, original-language search, reviewed connections, six views and 1,046 writings are available for exploration. Published selections have specific limits. The [implementation plan](TASKS.md) records separate decisions for text batches, comparisons, interpretations and release readiness. Earlier alpha releases cover only their recorded scope.

### Follow a reading through the six views

In Liturgical Year, open a service and choose a reading. Open **References → History** and choose a writing with a matching opening address. Select a paragraph. Close History, choose **← Map**, switch from Cosmos to Book rings and open **History & writings** again. Use the numbered paragraph link to share the reading, service, layout and exact witness. A missing opening address says nothing about references elsewhere in a work.

Switch to **All verses** to explore the same passage in the Scripture Galaxy. A range has one leading star. The reader opens the whole range, while threads in this layout describe the leading star. Selecting another star starts a new passage. In **Golden Thread**, inspect the source at each step. A selection without an endpoint offers an example that you can trace deliberately. **Quiet reading** opens Lectio Divina. Its reading link leaves your personal trail behind.

### Read St John with the Fathers

In Cosmos choose **Reviewed connections**, then **Only · St John · chapter by chapter**. Begin with any of the 21 chapters. **Read in Empyreum** opens the cited paragraph of St John Chrysostom or St Augustine of Hippo. Return to the connection to read the Gospel or follow an adjacent chapter. From Scripture, **References** takes you back to the interpretation.

### Next checks

- Verify the six-view journey and the return to a writing group on the integration branch. Use both text and graphical navigation.
- The [29 December decisions](sources/alpha/decisions-29.json) cover the named C09, F09, G07 and St John revisions. Recheck the two offices, both reading trails and the offline library with the full distribution.
- Use the Offline library for the three English editions and the two journeys, *The brothers and the song* and *In the beginning*. Keep the full offline journey, named-device measurements, independent reader trials and release approval as separate checks.

### Ongoing — Care for the collection

Review corrections, audit rights and broken links, rerun alignment tests and publish coverage changes. Revisit underrepresented books and traditions with specialist readers. Keep the Daniel 3 journey as a test for every release. Track attribution corrections and where readers lose their way.

### Study tools added on 27 December

In Word study, keep two independently selected chapters for comparison. Use a supplied lemma or search by spelling and open the occurrence counts by book. The counts are raw frequencies. Correspondence between words requires separate evidence.

Search across all English editions from the sky to include matching topic labels, service details and writing titles. In Bookmarks, save a note on the current passage or return to one of the last 30 locations. Notes and recent reading stay in this browser. Saving an empty note removes it. Clear local data removes both.

In Liturgical Year, Today follows the device date. The numbered circle and service list cover the same selected dates. Open Apostolic Fathers to download a credited plain-text copy.
