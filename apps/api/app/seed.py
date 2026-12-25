from __future__ import annotations

"""Idempotent seed script for ATHAR development & demonstration.

All educational fixtures seeded here are clearly labeled original ATHAR
development content (is_fixture=True) with NO fabricated YouTube URLs, NO
copyrighted transcripts, and NO fake user statistics or testimonials.
"""

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal, init_db
from app.core.security import hash_password
from app.models.entities import (
    Course,
    CourseModule,
    Craft,
    IngestionJob,
    KnowledgeChunk,
    KnowledgeEntity,
    KnowledgeRelationship,
    LearningPath,
    LearningPathItem,
    Lesson,
    LessonSource,
    Question,
    QuestionOption,
    Quiz,
    Role,
    SimulationDefinition,
    Skill,
    Source,
    SourceTranscript,
    TranscriptSegment,
    User,
    UserProfile,
    UserRole,
)
from app.services.ingestion.pipeline import run_ingestion_job_sync


def _get_or_create_role(db: Session, name: str, description: str) -> Role:
    r = db.query(Role).filter(Role.name == name).first()
    if not r:
        r = Role(name=name, description=description)
        db.add(r)
        db.flush()
    return r


def _get_or_create_user(db: Session, email: str, password: str, full_name: str, role: Role) -> User:
    u = db.query(User).filter(User.email == email).first()
    if not u:
        u = User(
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            preferred_language="en",
            is_active=True,
            email_verified=True,
        )
        db.add(u)
        db.flush()
        db.add(UserRole(user_id=u.id, role_id=role.id))
        db.add(UserProfile(user_id=u.id, region="Morocco", bio="ATHAR development account"))
        db.flush()
    return u


def _get_or_create_entity(db: Session, craft_id: str, entity_type: str, slug: str, label: str, description: str = "") -> KnowledgeEntity:
    ent = (
        db.query(KnowledgeEntity)
        .filter(KnowledgeEntity.craft_id == craft_id, KnowledgeEntity.entity_type == entity_type, KnowledgeEntity.slug == slug)
        .first()
    )
    if not ent:
        ent = KnowledgeEntity(craft_id=craft_id, entity_type=entity_type, slug=slug, label=label, description=description)
        db.add(ent)
        db.flush()
    return ent


def _link(db: Session, craft_id: str, src: KnowledgeEntity, rel: str, tgt: KnowledgeEntity, note: str = "") -> None:
    exists = (
        db.query(KnowledgeRelationship)
        .filter(
            KnowledgeRelationship.source_entity_id == src.id,
            KnowledgeRelationship.relation_type == rel,
            KnowledgeRelationship.target_entity_id == tgt.id,
        )
        .first()
    )
    if not exists:
        db.add(KnowledgeRelationship(craft_id=craft_id, source_entity_id=src.id, relation_type=rel, target_entity_id=tgt.id, evidence_note=note))


def seed_all() -> None:
    settings = get_settings()
    init_db()
    db = SessionLocal()
    try:
        # 1. Roles
        r_admin = _get_or_create_role(db, "admin", "Platform administrator")
        r_reviewer = _get_or_create_role(db, "reviewer", "Content and safety reviewer")
        _get_or_create_role(db, "artisan", "Verified artisan / domain expert (future studio)")
        r_learner = _get_or_create_role(db, "learner", "Learner account")

        # 2. Optional demo accounts (dev only)
        admin_user = None
        if settings.seed_demo_accounts:
            admin_user = _get_or_create_user(db, "admin@athar.example", "AtharAdmin!2026", "ATHAR Administrator", r_admin)
            _get_or_create_user(db, "reviewer@athar.example", "AtharReview!2026", "ATHAR Content Reviewer", r_reviewer)
            _get_or_create_user(db, "learner@athar.example", "AtharLearn!2026", "ATHAR Demo Learner", r_learner)

        # 3. Crafts
        zellige = db.query(Craft).filter(Craft.slug == "moroccan-zellige").first()
        if not zellige:
            zellige = Craft(
                slug="moroccan-zellige",
                category="architectural-heritage",
                name_en="Moroccan Zellige",
                name_fr="Zellige Marocain",
                name_ar="الزليج المغربي",
                summary_en="Precision geometric mosaic art rooted in Fez, uniting radial symmetry, proportional grids, and hand-cut glazed terracotta.",
                summary_fr="Art de la mosaïque géométrique de précision ancré à Fès, unissant symétrie radiale et terre cuite émaillée.",
                summary_ar="فن الفسيفساء الهندسية الدقيقة المتجذر في فاس، يجمع بين التماثل الإشعاعي والفخار المزجج.",
                origin_region="Fez & Meknes, Morocco",
                accent_color="#27594D",
                safety_level="moderate",
                safety_notice="Digital Zellige Studio teaches geometry and composition only. Real tile cutting (menqach) produces sharp ceramic shards and dust requiring eye protection, ventilation, and in-person supervision.",
                tools=["Compass", "Straightedge ruler", "Geometric grid", "Menqach (traditional hammer, supervised use only)"],
                materials=["Glazed terracotta clay", "Natural mineral pigments (cobalt, emerald, ochre, ivory)", "Lime plaster"],
                workshop_slug="zellige-studio",
                is_published=True,
                is_flagship=True,
                display_order=1,
            )
            db.add(zellige)
            db.flush()

        wood = db.query(Craft).filter(Craft.slug == "woodworking").first()
        if not wood:
            wood = Craft(
                slug="woodworking",
                category="functional-craft",
                name_en="Woodworking",
                name_fr="Menuiserie & Ébénisterie",
                name_ar="النجارة التقليدية والحديثة",
                summary_en="Foundational timber craft covering wood species, accurate measurement, material estimation, joinery logic, and furniture frame planning.",
                summary_fr="Art du bois couvrant les essences, les mesures précises, l'estimation de matière et l'assemblage.",
                summary_ar="أساسيات حرفة الخشب: أنواع الأخشاب، القياس الدقيق، حساب المواد وتخطيط التجميع.",
                origin_region="Atlas & Rif Regions, Morocco",
                accent_color="#A65C39",
                safety_level="high_supervision_required",
                safety_notice="ATHAR Woodworking Studio is strictly a spatial planning and measurement exercise. Never operate saws, routers, or sharp chisels without qualified in-person safety training and protective gear.",
                tools=["Measuring tape", "Carpenter square", "Marking pencil", "Level", "Clamps"],
                materials=["Cedar", "Oak", "Pine", "Walnut", "Wood glue", "Wooden dowels"],
                workshop_slug="woodworking-studio",
                is_published=True,
                is_flagship=True,
                display_order=2,
            )
            db.add(wood)
            db.flush()

        # Future catalog preview entries (configurable craft system proof)
        future_crafts = [
            ("pottery-ceramics", "pottery", "Pottery & Ceramics", "Poterie & Céramique", "الفخار والخزف", "Safi & Fez, Morocco", "#B58B50", 3),
            ("leatherworking", "leather", "Leatherworking", "Maroquinerie", "الدباغة والجلد", "Fez & Marrakesh, Morocco", "#8A4F30", 4),
            ("carpet-weaving", "textiles", "Amazigh Carpet Weaving", "Tissage de Tapis Amazigh", "نسيج الزربية الأمازيغية", "Middle Atlas, Morocco", "#9B4433", 5),
            ("electronics-repair", "technical", "Electronics Repair", "Réparation Électronique", "إصلاح الإلكترونيات", "Global Vocational", "#2C5E52", 6),
        ]
        for slug, cat, n_en, n_fr, n_ar, region, color, order in future_crafts:
            if not db.query(Craft).filter(Craft.slug == slug).first():
                db.add(Craft(
                    slug=slug,
                    category=cat,
                    name_en=n_en,
                    name_fr=n_fr,
                    name_ar=n_ar,
                    summary_en=f"Planned ATHAR domain for {n_en}. Extensible taxonomy ready for authorized sources and expert curation.",
                    summary_fr=f"Domaine ATHAR prévu pour {n_fr}.",
                    summary_ar=f"مجال مستقبلي في أثر لتوثيق حرفة {n_ar}.",
                    origin_region=region,
                    accent_color=color,
                    is_published=False,
                    is_flagship=False,
                    display_order=order,
                ))
        db.flush()

        # 4. Skills (Digital Skill Twin foundation)
        s_zel_shapes = _get_or_create_skill(db, zellige.id, "geometric-shapes", "Geometric Shape Recognition", "التعرف على الأشكال الهندسية", "beginner", ["Compass", "Straightedge ruler"], ["Terracotta"])
        s_zel_sym = _get_or_create_skill(db, zellige.id, "radial-symmetry", "Radial Symmetry & Khatam Construction", "التماثل الإشعاعي وبناء الخاتم", "beginner", ["Geometric grid", "Compass"], ["Glazed clay"])
        s_zel_color = _get_or_create_skill(db, zellige.id, "zellige-palettes", "Traditional Color Harmony", "تناسق الألوان التقليدية", "intermediate", ["Color chart"], ["Cobalt", "Emerald", "Ochre", "Ivory"])

        s_wood_meas = _get_or_create_skill(db, wood.id, "measurement-estimation", "Measurement & Material Estimation", "القياس وحساب المواد", "beginner", ["Measuring tape", "Carpenter square", "Marking pencil"], ["Pine", "Cedar"])
        s_wood_frame = _get_or_create_skill(db, wood.id, "frame-joinery", "Stool Frame & Stretcher Rail Logic", "تجميع الهيكل والعوارض", "beginner", ["Clamps", "Level"], ["Oak", "Wooden dowels", "Wood glue"])
        s_wood_safety = _get_or_create_skill(db, wood.id, "workshop-safety", "Physical Safety Awareness", "الوعي بالسلامة داخل الورشة", "beginner", ["Goggles", "Dust mask"], ["Timber"])

        # 5. Knowledge Graph Entities & Relationships
        e_zel_craft = _get_or_create_entity(db, zellige.id, "craft", "moroccan-zellige", "Moroccan Zellige", "Flagship geometric mosaic heritage craft.")
        e_zel_shapes = _get_or_create_entity(db, zellige.id, "skill", "geometric-shapes", "Geometric Shapes", "Squares, triangles, rhombuses, hexagons, octagons.")
        e_zel_sym = _get_or_create_entity(db, zellige.id, "skill", "radial-symmetry", "Radial Symmetry (Khatam)", "4-fold and 8-fold rotational symmetry.")
        e_zel_color = _get_or_create_entity(db, zellige.id, "concept", "color-harmony", "Traditional Color Palette", "Cobalt, emerald, ochre, and ivory glaze balance.")
        e_zel_grid = _get_or_create_entity(db, zellige.id, "tool", "geometric-grid", "Geometric Grid & Compass", "Core drafting layout tools.")
        e_zel_ws = _get_or_create_entity(db, zellige.id, "workshop", "zellige-studio", "Zellige Studio (2D)", "Interactive pattern design simulation.")
        e_zel_safe = _get_or_create_entity(db, zellige.id, "safety", "shard-safety", "Ceramic Shard Protection", "Eye protection and supervision for physical cutting.")

        _link(db, zellige.id, e_zel_craft, "CONTAINS", e_zel_shapes)
        _link(db, zellige.id, e_zel_craft, "CONTAINS", e_zel_sym)
        _link(db, zellige.id, e_zel_sym, "REQUIRES", e_zel_shapes, "Master basic polygons before rotating radial rosettes.")
        _link(db, zellige.id, e_zel_sym, "USES", e_zel_grid)
        _link(db, zellige.id, e_zel_ws, "PRACTICES", e_zel_sym)
        _link(db, zellige.id, e_zel_ws, "PRACTICES", e_zel_color)
        _link(db, zellige.id, e_zel_safe, "APPLIES_TO", e_zel_craft)

        e_wood_craft = _get_or_create_entity(db, wood.id, "craft", "woodworking", "Woodworking", "Timber measurement and assembly fundamentals.")
        e_wood_meas = _get_or_create_entity(db, wood.id, "skill", "measurement-estimation", "Measurement & Area", "Length, width, thickness, and surface area.")
        e_wood_frame = _get_or_create_entity(db, wood.id, "skill", "frame-joinery", "Stool Frame Assembly", "Tabletop, four legs, front and back stretcher rails.")
        e_wood_tape = _get_or_create_entity(db, wood.id, "tool", "measuring-tape", "Measuring Tape & Square", "Checks lengths and 90-degree corners.")
        e_wood_cedar = _get_or_create_entity(db, wood.id, "material", "cedar-oak", "Cedar, Pine & Oak", "Common timber choices for practice and furniture.")
        e_wood_ws = _get_or_create_entity(db, wood.id, "workshop", "woodworking-studio", "Woodworking Studio (3D)", "Interactive stool assembly and measurement check.")
        e_wood_safe = _get_or_create_entity(db, wood.id, "safety", "machinery-supervision", "Power Tool Supervision", "Simulations do not certify dangerous machinery operation.")

        _link(db, wood.id, e_wood_craft, "CONTAINS", e_wood_meas)
        _link(db, wood.id, e_wood_craft, "CONTAINS", e_wood_frame)
        _link(db, wood.id, e_wood_frame, "REQUIRES", e_wood_meas)
        _link(db, wood.id, e_wood_meas, "USES", e_wood_tape)
        _link(db, wood.id, e_wood_frame, "USES", e_wood_cedar)
        _link(db, wood.id, e_wood_ws, "PRACTICES", e_wood_frame)
        _link(db, wood.id, e_wood_safe, "APPLIES_TO", e_wood_craft)

        # 6. Original Authorized Fixture Sources + Transcripts + Ingestion (builds real chunks & embeddings!)
        zel_transcript_text = (
            "History and Proportions: Moroccan Zellige evolved in medieval Fez into an exacting architectural mosaic art. "
            "Artisans build complex wall and fountain panels from hand-cut glazed terracotta tiles arranged on a strict geometric grid using a compass and straightedge ruler.\n\n"
            "Constructing the Khatam Eight-Point Star: The classic khatam eight-point star is constructed from two identical squares centered on the same point, where the second square is rotated exactly 45 degrees relative to the first. "
            "This fundamental rotation produces eight balanced vertices and guides the placement of surrounding polygons.\n\n"
            "Radial Symmetry and Spacing: Always verify rotational symmetry from the center outward before filling outer borders. "
            "Checking 4-fold or 8-fold radial alignment prevents unintended gaps and overlapping pieces that disrupt the tessellation rhythm.\n\n"
            "Traditional Color Palettes: Classical Moroccan Zellige palettes combine natural mineral glazes: deep cobalt blue, indigo, emerald green, warm ochre, and uncolored ivory terracotta. "
            "High contrast between ivory grounds and cobalt or emerald centers makes geometric stars legible from across a courtyard.\n\n"
            "Safety Awareness: While digital workshops help learners reason about proportion, rotation, and color harmony, cutting real glazed clay tiles with a menqach produces sharp shards and fine dust. "
            "Physical practice always requires protective goggles, proper ventilation, and qualified in-person supervision."
        )

        wood_transcript_text = (
            "Timber Selection and Properties: Woodworkers choose timber based on grain, density, and moisture stability. "
            "Cedar is aromatic and light for decorative work, pine is soft and approachable for learning layouts, while oak and walnut resist wear for furniture tops and structural frames.\n\n"
            "Measurement Fundamentals and Surface Area: Accurate measurement begins with a reliable measuring tape, a carpenter square for 90-degree checks, and a sharp marking pencil. "
            "To estimate wood surface area for a rectangular tabletop, multiply length by width in the same unit. For example, a 60 centimeter by 40 centimeter tabletop has a surface area of 2400 square centimeters. At 3 centimeters thick, its volume is 7200 cubic centimeters.\n\n"
            "Stool Frame and Stretcher Rails: A simple wooden stool consists of a tabletop, four supporting legs, and horizontal stretcher rails connecting the legs. "
            "The role of front and back stretcher rails is to brace each leg against sideways racking, distributing loads and improving frame stability during alignment and assembly.\n\n"
            "Assembly Sequence and Inspection: Assemble and square the legs with the stretcher rails first before securing the tabletop. "
            "Check that opposite diagonals match in length and verify with a level before final clamping.\n\n"
            "Physical Safety Policy: Digital simulations teach spatial planning, part alignment, and material math only. "
            "They cannot validate real-world structural load engineering or certify safe operation of saws, routers, or hazardous machinery. Always work under qualified physical supervision with protective goggles and dust control."
        )

        zel_src = _ensure_processed_fixture_source(
            db,
            craft=zellige,
            title="ATHAR Original Guide: Moroccan Zellige Geometry & Khatam Foundations",
            creator="ATHAR Original Educational Fixture (Development)",
            description="Original, license-clean foundation text written specifically for ATHAR local development and retrieval evaluation.",
            transcript_text=zel_transcript_text,
            duration_seconds=420,
            actor=admin_user,
        )
        wood_src = _ensure_processed_fixture_source(
            db,
            craft=wood,
            title="ATHAR Original Guide: Woodworking Measurement, Estimation & Stool Frame Logic",
            creator="ATHAR Original Educational Fixture (Development)",
            description="Original, license-clean foundation text written specifically for ATHAR local development and retrieval evaluation.",
            transcript_text=wood_transcript_text,
            duration_seconds=480,
            actor=admin_user,
        )

        # 7. Published Flagship Courses
        zel_course = _ensure_zellige_course(db, zellige, zel_src, s_zel_shapes, s_zel_sym, s_zel_color)
        wood_course = _ensure_wood_course(db, wood, wood_src, s_wood_meas, s_wood_frame, s_wood_safety)

        # Link knowledge chunks to published courses for precise RAG filtering
        db.query(KnowledgeChunk).filter(KnowledgeChunk.source_id == zel_src.id).update({"course_id": zel_course.id})
        db.query(KnowledgeChunk).filter(KnowledgeChunk.source_id == wood_src.id).update({"course_id": wood_course.id})

        # 8. Learning Paths
        if not db.query(LearningPath).filter(LearningPath.slug == "discover-zellige").first():
            lp1 = LearningPath(
                craft_id=zellige.id,
                slug="discover-zellige",
                title="Discover Moroccan Zellige",
                description="From historical proportions to constructing an 8-point Khatam rosette in the Zellige Studio.",
                difficulty="beginner",
                estimated_hours=2.5,
            )
            db.add(lp1)
            db.flush()
            for idx, (itype, ref, ttl) in enumerate([
                ("course", zel_course.slug, "Zellige Geometry & Khatam Foundations"),
                ("workshop", "zellige-studio", "Practice: Khatam Center & Symmetry Rosette"),
            ]):
                db.add(LearningPathItem(learning_path_id=lp1.id, order_index=idx, item_type=itype, ref_id=ref, title=ttl))

        if not db.query(LearningPath).filter(LearningPath.slug == "intro-woodworking").first():
            lp2 = LearningPath(
                craft_id=wood.id,
                slug="intro-woodworking",
                title="Woodworking Foundations & Planning",
                description="Learn timber properties, area/volume math, and assemble a braced wooden stool digitally.",
                difficulty="beginner",
                estimated_hours=2.5,
            )
            db.add(lp2)
            db.flush()
            for idx, (itype, ref, ttl) in enumerate([
                ("course", wood_course.slug, "Measurement, Material Math & Frame Logic"),
                ("workshop", "woodworking-studio", "Practice: 3D Stool Assembly & Area Check"),
            ]):
                db.add(LearningPathItem(learning_path_id=lp2.id, order_index=idx, item_type=itype, ref_id=ref, title=ttl))

        # 9. Virtual Workshop Definitions
        if not db.query(SimulationDefinition).filter(SimulationDefinition.slug == "zellige-studio").first():
            db.add(SimulationDefinition(
                craft_id=zellige.id,
                slug="zellige-studio",
                title="Zellige Studio",
                workshop_type="zellige_2d",
                description="Interactive 2D geometric composition workshop featuring mathematically accurate polygons, radial symmetry, snapping, validation, and SVG/PNG export.",
                limitation_notice="Geometric design practice only — does not simulate physical clay tile cutting (menqach) or lime-plaster installation.",
                challenges=[
                    {
                        "id": "khatam-center",
                        "title": "Challenge 1: Build a Khatam Star Center",
                        "difficulty": "beginner",
                        "instructions": "Place at least 4 pieces using 2+ traditional colors and include an 8-point Khatam star (or a square rotated 45°) with zero overlaps.",
                    },
                    {
                        "id": "symmetry-rosette",
                        "title": "Challenge 2: Radial Symmetry Rosette",
                        "difficulty": "intermediate",
                        "instructions": "Enable 4-fold or 8-fold symmetry, combine at least 2 distinct shapes and 2+ colors, and place at least 8 clean pieces.",
                    },
                    {
                        "id": "free",
                        "title": "Free Creative Mode",
                        "difficulty": "all",
                        "instructions": "Explore Moroccan geometry freely, save your original pattern to your portfolio, or export it as SVG/PNG.",
                    },
                ],
                is_public=True,
            ))

        if not db.query(SimulationDefinition).filter(SimulationDefinition.slug == "woodworking-studio").first():
            db.add(SimulationDefinition(
                craft_id=wood.id,
                slug="woodworking-studio",
                title="Woodworking Studio",
                workshop_type="woodworking_3d",
                description="Lightweight procedural 3D wooden stool assembly workshop (with automatic 2D fallback) paired with interactive area and volume measurement checks.",
                limitation_notice="Educational planning and spatial assembly simulation only — not structural engineering validation or hazardous machinery safety certification.",
                challenges=[
                    {
                        "id": "stool-assembly",
                        "title": "Challenge 1: Stool Frame Assembly & Area Check",
                        "difficulty": "beginner",
                        "instructions": "Snap all 4 legs, front and back stretcher rails, and the 60×40 cm tabletop into alignment. Verify the tabletop surface area (cm²).",
                    },
                    {
                        "id": "measurement-basics",
                        "title": "Challenge 2: Measurement & Estimation Drill",
                        "difficulty": "beginner",
                        "instructions": "Inspect dimensions in exploded view, snap the full assembly, and confirm the tabletop surface area calculation.",
                    },
                ],
                is_public=True,
            ))

        db.commit()
        print("ATHAR database seeded successfully (idempotent).")
    finally:
        db.close()


def _get_or_create_skill(db: Session, craft_id: str, slug: str, name: str, name_ar: str, difficulty: str, tools: list[str], materials: list[str]) -> Skill:
    s = db.query(Skill).filter(Skill.craft_id == craft_id, Skill.slug == slug).first()
    if not s:
        s = Skill(
            craft_id=craft_id,
            slug=slug,
            name=name,
            name_ar=name_ar,
            difficulty=difficulty,
            related_tools=tools,
            related_materials=materials,
            description=f"Structured foundational skill in {name}.",
            safety_constraints=["Follow reviewed safety notice before physical workshop practice."],
            review_status="approved",
        )
        db.add(s)
        db.flush()
    return s


def _ensure_processed_fixture_source(
    db: Session,
    craft: Craft,
    title: str,
    creator: str,
    description: str,
    transcript_text: str,
    duration_seconds: int,
    actor: User | None,
) -> Source:
    src = db.query(Source).filter(Source.title == title).first()
    if src and db.query(KnowledgeChunk).filter(KnowledgeChunk.source_id == src.id).count() > 0:
        return src
    if not src:
        src = Source(
            craft_id=craft.id,
            source_type="original_fixture",
            original_url="",
            title=title,
            creator=creator,
            description=description,
            language="en",
            duration_seconds=duration_seconds,
            license_info="CC-BY-4.0 / Original ATHAR Development Fixture",
            attribution_text="Authored specifically for ATHAR local development so all retrieval and course flows run without unauthorized content.",
            rights_status="PUBLIC_DOMAIN",
            allow_processing=True,
            allow_training=False,
            allow_publication=True,
            review_status="approved",
            is_fixture=True,
            created_by_id=actor.id if actor else None,
        )
        db.add(src)
        db.flush()
        db.add(SourceTranscript(source_id=src.id, language="en", origin="fixture", raw_text=transcript_text, is_verified=True))
        db.flush()

    job = IngestionJob(source_id=src.id, status="queued", created_by_id=actor.id if actor else None)
    db.add(job)
    db.commit()
    run_ingestion_job_sync(job.id, db=db)
    return src


def _ensure_zellige_course(db: Session, craft: Craft, src: Source, s_shapes: Skill, s_sym: Skill, s_color: Skill) -> Course:
    course = db.query(Course).filter(Course.slug == "zellige-geometry-foundations").first()
    if course:
        return course

    course = Course(
        craft_id=craft.id,
        slug="zellige-geometry-foundations",
        title="Moroccan Zellige: Geometry, Symmetry & Pattern Design",
        title_ar="الزليج المغربي: الهندسة والتماثل وتصميم الأنماط",
        description="A structured introduction to Moroccan Zellige geometry covering the 8-point Khatam star, radial symmetry, traditional mineral palettes, and safety awareness. Paired with the interactive Zellige Studio.",
        difficulty="beginner",
        language="en",
        estimated_minutes=45,
        learning_objectives=[
            "Construct the 8-point Khatam star from two squares offset by 45 degrees.",
            "Apply 4-fold and 8-fold radial symmetry without overlaps or unintended gaps.",
            "Recognize traditional Moroccan Zellige mineral color harmonies.",
            "Understand safety boundaries separating digital design from physical cutting.",
        ],
        prerequisites=["Basic polygon recognition (square, triangle, octagon)."],
        glossary=[
            {"term": "Khatam", "definition": "The foundational 8-point star formed by rotating one square 45° over another."},
            {"term": "Menqach", "definition": "Traditional sharp-edged hammer used by master artisans (maalems) to hand-cut fired clay tiles."},
            {"term": "Tessellation", "definition": "Repeating geometric tiling with no unintended overlaps or gaps."},
        ],
        tools=["Compass", "Straightedge ruler", "Geometric grid"],
        materials=["Glazed terracotta clay", "Cobalt", "Emerald", "Ochre", "Ivory"],
        safety_notice=craft.safety_notice,
        workshop_slug="zellige-studio",
        status="published",
        is_fixture=True,
        generated_from_source_id=src.id,
    )
    db.add(course)
    db.flush()

    m1 = CourseModule(course_id=course.id, title="Module 1: Principles of Zellige Geometry", description="Proportions, Khatam construction, and radial alignment.", order_index=0)
    db.add(m1)
    db.flush()

    segs = db.query(TranscriptSegment).filter(TranscriptSegment.source_id == src.id).order_by(TranscriptSegment.segment_index).all()
    lesson_specs = [
        ("Origins & Proportional Grids", "Understand how Fez artisans establish strict geometric grids before placing any tile.", 0, "khatam-center"),
        ("Building the Khatam Eight-Point Star", "Learn the 45-degree rotated square construction behind the classic Moroccan star.", 1, "khatam-center"),
        ("Radial Symmetry & Traditional Palettes", "Combine 4-fold/8-fold symmetry with balanced cobalt, emerald, ochre, and ivory glazes.", 2, "symmetry-rosette"),
    ]
    for idx, (title, summary, seg_idx, chal_id) in enumerate(lesson_specs):
        seg = segs[min(seg_idx, len(segs) - 1)] if segs else None
        content = (
            f"## {title}\n\n{seg.text if seg else summary}\n\n"
            "### Practical Takeaway\nOpen the **Zellige Studio** linked below to practice this principle with real-time geometric validation."
        )
        les = Lesson(
            module_id=m1.id,
            course_id=course.id,
            title=title,
            summary=summary,
            content_markdown=content,
            order_index=idx,
            duration_seconds=180,
            objectives=[summary],
            key_concepts=["Khatam", "Radial symmetry", "Color contrast"],
            tools=["Compass", "Straightedge ruler", "Geometric grid"],
            materials=["Glazed terracotta", "Cobalt", "Emerald", "Ivory"],
            chapters=[{"title": title, "start_seconds": seg.start_seconds if seg else 0}],
            safety_note=craft.safety_notice,
            workshop_challenge_id=chal_id,
        )
        db.add(les)
        db.flush()
        if seg:
            db.add(LessonSource(lesson_id=les.id, source_id=src.id, start_seconds=seg.start_seconds, end_seconds=seg.end_seconds, excerpt=seg.text[:260]))

    quiz = Quiz(
        course_id=course.id,
        title="Zellige Geometry Knowledge Check",
        description="Verify your theoretical understanding of Khatam construction, radial symmetry, and safety awareness.",
        passing_score=70,
    )
    db.add(quiz)
    db.flush()

    q1 = Question(
        quiz_id=quiz.id,
        question_type="mcq",
        prompt="By how many degrees do you rotate the second square to construct a classic Khatam eight-point star?",
        explanation="Two identical squares sharing a center rotated 45° apart create eight evenly spaced vertices.",
        correct_answer_json="45",
        skill_id=s_sym.id,
        order_index=0,
    )
    db.add(q1)
    db.flush()
    for i, (k, lbl) in enumerate([("30", "30 degrees"), ("45", "45 degrees"), ("60", "60 degrees"), ("90", "90 degrees")]):
        db.add(QuestionOption(question_id=q1.id, value_key=k, label=lbl, order_index=i))

    q2 = Question(
        quiz_id=quiz.id,
        question_type="true_false",
        prompt="Completing the digital Zellige Studio certifies a learner to safely cut glazed ceramic tiles with a menqach.",
        explanation="False. Digital workshops teach geometric design and composition only; physical cutting requires protective gear and in-person supervision.",
        correct_answer_json="false",
        skill_id=s_shapes.id,
        order_index=1,
    )
    db.add(q2)
    db.flush()
    for i, (k, lbl) in enumerate([("true", "True"), ("false", "False")]):
        db.add(QuestionOption(question_id=q2.id, value_key=k, label=lbl, order_index=i))

    q3 = Question(
        quiz_id=quiz.id,
        question_type="multi_answer",
        prompt="Which colors belong to the traditional Moroccan Zellige glaze palette?",
        explanation="Classical palettes emphasize cobalt blue, emerald green, warm ochre, indigo, and ivory terracotta.",
        correct_answer_json=["cobalt", "emerald", "ivory"],
        skill_id=s_color.id,
        order_index=2,
    )
    db.add(q3)
    db.flush()
    for i, (k, lbl) in enumerate([("cobalt", "Cobalt blue"), ("emerald", "Emerald green"), ("neon", "Neon magenta"), ("ivory", "Ivory terracotta")]):
        db.add(QuestionOption(question_id=q3.id, value_key=k, label=lbl, order_index=i))

    return course


def _ensure_wood_course(db: Session, craft: Craft, src: Source, s_meas: Skill, s_frame: Skill, s_safety: Skill) -> Course:
    course = db.query(Course).filter(Course.slug == "woodworking-measurement-assembly").first()
    if course:
        return course

    course = Course(
        craft_id=craft.id,
        slug="woodworking-measurement-assembly",
        title="Woodworking Fundamentals: Measurement & Frame Assembly",
        title_ar="أساسيات النجارة: القياس وتجميع الهيكل",
        description="Build reliable spatial planning habits: timber properties, tabletop area and volume calculations, stretcher rail stability, and responsible physical safety awareness.",
        difficulty="beginner",
        language="en",
        estimated_minutes=40,
        learning_objectives=[
            "Differentiate common woods such as cedar, pine, oak, and walnut.",
            "Calculate rectangular surface area and volume accurately in metric units.",
            "Explain how stretcher rails brace stool legs against sideways racking.",
            "Distinguish digital spatial practice from supervised workshop safety.",
        ],
        prerequisites=["Basic arithmetic (multiplication and metric units)."],
        glossary=[
            {"term": "Stretcher rail", "definition": "Horizontal timber connecting furniture legs to prevent sideways racking."},
            {"term": "Surface area", "definition": "Length × width in squared units (e.g., cm²), used to estimate sheet and finish material."},
            {"term": "Racking", "definition": "Sideways deformation of a frame under lateral force."},
        ],
        tools=["Measuring tape", "Carpenter square", "Marking pencil", "Level", "Clamps"],
        materials=["Cedar", "Pine", "Oak", "Walnut"],
        safety_notice=craft.safety_notice,
        workshop_slug="woodworking-studio",
        status="published",
        is_fixture=True,
        generated_from_source_id=src.id,
    )
    db.add(course)
    db.flush()

    m1 = CourseModule(course_id=course.id, title="Module 1: Planning, Math & Stool Structure", description="Timber selection, area calculations, and braced frame assembly.", order_index=0)
    db.add(m1)
    db.flush()

    segs = db.query(TranscriptSegment).filter(TranscriptSegment.source_id == src.id).order_by(TranscriptSegment.segment_index).all()
    lesson_specs = [
        ("Timber Characteristics & Selection", "Compare pine, cedar, oak, and walnut for furniture and learning projects.", 0, "stool-assembly"),
        ("Measurement & Tabletop Area Math", "Compute surface area (60×40 cm) and volume accurately before any cut.", 1, "measurement-basics"),
        ("Stool Frame & Stretcher Rail Logic", "Understand why legs and stretcher rails are braced before fixing the top.", 2, "stool-assembly"),
    ]
    for idx, (title, summary, seg_idx, chal_id) in enumerate(lesson_specs):
        seg = segs[min(seg_idx, len(segs) - 1)] if segs else None
        les = Lesson(
            module_id=m1.id,
            course_id=course.id,
            title=title,
            summary=summary,
            content_markdown=f"## {title}\n\n{seg.text if seg else summary}\n\n### Practical Exercise\nSwitch to the **Woodworking Studio (3D)** to snap each stool component and verify your surface area calculation.",
            order_index=idx,
            duration_seconds=180,
            objectives=[summary],
            key_concepts=["Surface area", "Stretcher rail", "Square alignment"],
            tools=["Measuring tape", "Carpenter square", "Marking pencil"],
            materials=["Cedar", "Pine", "Oak"],
            chapters=[{"title": title, "start_seconds": seg.start_seconds if seg else 0}],
            safety_note=craft.safety_notice,
            workshop_challenge_id=chal_id,
        )
        db.add(les)
        db.flush()
        if seg:
            db.add(LessonSource(lesson_id=les.id, source_id=src.id, start_seconds=seg.start_seconds, end_seconds=seg.end_seconds, excerpt=seg.text[:260]))

    quiz = Quiz(
        course_id=course.id,
        title="Woodworking Fundamentals Check",
        description="Test your measurement math, stool frame knowledge, and physical safety awareness.",
        passing_score=70,
    )
    db.add(quiz)
    db.flush()

    q1 = Question(
        quiz_id=quiz.id,
        question_type="numeric",
        prompt="What is the surface area (in cm²) of a rectangular tabletop measuring 60 cm by 40 cm?",
        explanation="Surface area = length × width = 60 × 40 = 2400 cm².",
        correct_answer_json=2400,
        numeric_tolerance=5.0,
        skill_id=s_meas.id,
        order_index=0,
    )
    db.add(q1)

    q2 = Question(
        quiz_id=quiz.id,
        question_type="mcq",
        prompt="What is the primary role of horizontal stretcher rails between stool legs?",
        explanation="Stretcher rails brace legs against sideways racking and stabilize the frame.",
        correct_answer_json="stability",
        skill_id=s_frame.id,
        order_index=1,
    )
    db.add(q2)
    db.flush()
    for i, (k, lbl) in enumerate([
        ("decoration", "Purely decorative coloring"),
        ("stability", "Bracing legs to prevent sideways racking and add stability"),
        ("weight", "Making the stool heavier to move"),
    ]):
        db.add(QuestionOption(question_id=q2.id, value_key=k, label=lbl, order_index=i))

    q3 = Question(
        quiz_id=quiz.id,
        question_type="true_false",
        prompt="Digital 3D assembly practice replaces in-person safety training for power saws and routers.",
        explanation="False. ATHAR strictly requires qualified physical supervision and protective equipment for hazardous tools.",
        correct_answer_json="false",
        skill_id=s_safety.id,
        order_index=2,
    )
    db.add(q3)
    db.flush()
    for i, (k, lbl) in enumerate([("true", "True"), ("false", "False")]):
        db.add(QuestionOption(question_id=q3.id, value_key=k, label=lbl, order_index=i))

    return course


if __name__ == "__main__":
    seed_all()
